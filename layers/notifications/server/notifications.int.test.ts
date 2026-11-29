import { randomUUID } from 'node:crypto'
import { closeBoss } from '@udda/platform/server/utils/jobs'
import { createBoss, installBossSchema } from '@udda/platform/server/lib/jobs/boss'
import { ensureQueues } from '@udda/platform/server/lib/jobs/queues'
import { drizzle } from 'drizzle-orm/node-postgres'
import { eq } from 'drizzle-orm'
import { pgTable, uuid } from 'drizzle-orm/pg-core'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureNotifications } from './config'
import { defineNotificationTables } from './db/schema'
import { notificationJobs } from './jobs'
import { registerNotificationSubscribers } from './subscribers'
import { createNotification } from './use-cases/create-notification/create-notification.use-case'
import { createUserNotifications } from './use-cases/create-user-notifications/create-user-notifications.use-case'
import { markAllNotificationsAsRead } from './use-cases/mark-all-notifications-as-read/mark-all-notifications-as-read.use-case'
import { markNotificationAsRead } from './use-cases/mark-notification-as-read/mark-notification-as-read.use-case'
import { viewMyNotifications } from './use-cases/view-my-notifications/view-my-notifications.use-case'
import { viewUnreadCount } from './use-cases/view-unread-count/view-unread-count.use-case'

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const pool = new pg.Pool({ connectionString: DATABASE_URL })
const db = drizzle({ client: pool })
const user = pgTable('user', { uuid: uuid().primaryKey() })
const tables = defineNotificationTables({ userUuid: user.uuid })
const TEST = 'system.test-notification'
const NARROW = 'system.narrow-notification'
let sender: string
let receiver: string

vi.stubGlobal('useRuntimeConfig', () => ({ role: 'web', databaseUrl: DATABASE_URL, jobs: { schema: 'boss', poolSize: 1 } }))

async function createUser(subject: string): Promise<string> {
  const { rows } = await pool.query<{ uuid: string }>(
    `INSERT INTO public."user" (user_id, email) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email RETURNING uuid`,
    [subject, `${subject}@udda.local`],
  )
  return rows[0]!.uuid
}

async function count(query: string, values: unknown[]): Promise<number> {
  return (await pool.query<{ count: number }>(query, values)).rows[0]!.count
}

beforeAll(async () => {
  await installBossSchema(DATABASE_URL, 'boss')
  const boss = await createBoss({ connectionString: DATABASE_URL, schema: 'boss', applicationName: 'udda-test-setup', max: 1, supervise: false }).start()
  await ensureQueues(boss, notificationJobs)
  await boss.stop({ graceful: false, close: true })

  configureNotifications({
    db,
    tables,
    userUuid: user.uuid,
    types: {
      [TEST]: { message: meta => String(meta.message) },
      [NARROW]: { message: meta => String(meta.message), recipients: userUuid => eq(userUuid, receiver) },
    },
  })
  registerNotificationSubscribers()

  sender = await createUser('notifications-int-sender')
  receiver = await createUser('notifications-int-receiver')
})

beforeEach(async () => {
  await pool.query('DELETE FROM public.user_notification')
  await pool.query('DELETE FROM public.notification')
  await pool.query(`DELETE FROM boss.job WHERE name = 'notifications.create-user-notifications'`)
})

afterAll(async () => {
  await closeBoss()
  await pool.end()
})

async function send(message: string): Promise<string> {
  const { notificationUuid } = await db.transaction(tx => createNotification(tx, { type: TEST, meta: { message }, createdByUserUuid: sender }))
  return notificationUuid
}

describe('notifications layer', () => {
  it('creates the notification, its domain event and the fan-out job in the caller transaction', async () => {
    const notificationUuid = await send('Hello')

    expect(await count('SELECT count(*)::int AS count FROM public.notification WHERE uuid = $1', [notificationUuid])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM public.domain_event_log WHERE type = 'notification.created' AND subject_id = $1`, [notificationUuid])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'notifications.create-user-notifications' AND data->>'notificationUuid' = $1`, [notificationUuid])).toBe(1)
  })

  it('creates nothing when the caller rolls back', async () => {
    const before = await count('SELECT count(*)::int AS count FROM public.notification', [])

    await expect(db.transaction(async (tx) => {
      await createNotification(tx, { type: TEST, meta: { message: 'x' }, createdByUserUuid: sender })
      throw new Error('rollback')
    })).rejects.toThrow('rollback')

    expect(await count('SELECT count(*)::int AS count FROM public.notification', [])).toBe(before)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'notifications.create-user-notifications'`, [])).toBe(0)
  })

  it('fans out to every user except the creator, once', async () => {
    const notificationUuid = await send('Fan out')

    const first = await createUserNotifications(notificationUuid)
    const second = await createUserNotifications(notificationUuid)

    expect(second.created).toBe(0)
    expect(await count(`SELECT count(*)::int AS count FROM public.domain_event_log WHERE type = 'user-notification.created' AND subject_id = $1`, [notificationUuid])).toBe(first.created)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, receiver])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, sender])).toBe(0)
  })

  it('fans out only to the users a type\'s recipients condition selects', async () => {
    const { notificationUuid } = await db.transaction(tx => createNotification(tx, { type: NARROW, meta: { message: 'Narrow' }, createdByUserUuid: sender }))

    await createUserNotifications(notificationUuid)

    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1', [notificationUuid])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, receiver])).toBe(1)
  })

  it('refuses a type the app did not configure', async () => {
    const before = await count('SELECT count(*)::int AS count FROM public.notification', [])

    await expect(db.transaction(tx => createNotification(tx, { type: 'unknown.type', meta: {}, createdByUserUuid: sender })))
      .rejects.toThrow('Unknown notification type "unknown.type"')

    expect(await count('SELECT count(*)::int AS count FROM public.notification', [])).toBe(before)
  })

  it('lists, counts and marks notifications as read for one user', async () => {
    const older = await send('Older')
    await createUserNotifications(older)
    const newer = await send('Newer')
    await createUserNotifications(newer)

    const page1 = await viewMyNotifications(receiver, { limit: 1 })
    expect(page1.items.map(item => item.message)).toEqual(['Newer'])
    expect(page1.items[0]!.createdAt).toMatch(/Z$/)
    expect(page1.meta.next).not.toBeNull()
    const page2 = await viewMyNotifications(receiver, { limit: 1, key: page1.meta.next! })
    expect(page2.items.map(item => item.message)).toEqual(['Older'])
    expect(page2.meta.next).toBeNull()

    expect(await viewUnreadCount(receiver)).toEqual({ amount: 2, exceedsLimit: false })
    await markNotificationAsRead(receiver, newer)
    expect(await viewUnreadCount(receiver)).toEqual({ amount: 1, exceedsLimit: false })
    expect((await viewMyNotifications(receiver, { limit: 10, onlyUnread: true })).items.map(item => item.message)).toEqual(['Older'])
    await markAllNotificationsAsRead(receiver)
    expect(await viewUnreadCount(receiver)).toEqual({ amount: 0, exceedsLimit: false })
  })

  it('pages through notifications created within the same millisecond (cursor keeps microseconds)', async () => {
    const at = async (createdAt: string, message: string): Promise<void> => {
      const { rows } = await pool.query<{ uuid: string }>(
        `INSERT INTO public.notification (created_at, type, meta, created_by_user_uuid) VALUES ($1, $2, $3, $4) RETURNING uuid`,
        [createdAt, TEST, { message }, sender],
      )
      await pool.query(`INSERT INTO public.user_notification (user_uuid, notification_uuid) VALUES ($1, $2)`, [receiver, rows[0]!.uuid])
    }
    await at('2030-01-01 00:00:00.123456+00', 'Later in the millisecond')
    await at('2030-01-01 00:00:00.123100+00', 'Earlier in the millisecond')

    const page1 = await viewMyNotifications(receiver, { limit: 1 })
    const page2 = await viewMyNotifications(receiver, { limit: 1, key: page1.meta.next! })

    expect([...page1.items, ...page2.items].map(item => item.message)).toEqual(['Later in the millisecond', 'Earlier in the millisecond'])
    expect(page1.items[0]!.createdAt).toBe('2030-01-01T00:00:00.123Z')
  })

  it('answers 404 for a notification the user did not receive', async () => {
    await expect(markNotificationAsRead(receiver, randomUUID())).rejects.toMatchObject({ status: '404', code: 'user_notification_not_found' })
  })
})
