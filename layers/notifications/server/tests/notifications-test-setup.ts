import { closeBoss } from '@udda/platform/server/utils/jobs'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import { createBoss, installBossSchema } from '@udda/platform/server/lib/jobs/boss'
import { ensureQueues } from '@udda/platform/server/lib/jobs/queues'
import { drizzle } from 'drizzle-orm/node-postgres'
import { eq } from 'drizzle-orm'
import { pgTable, uuid } from 'drizzle-orm/pg-core'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, vi } from 'vitest'
import type { NotificationUuid } from '../../shared/notification.schemas'
import { configureNotifications } from '../notifications.config'
import { defineNotificationTables } from '../db/notification.tables'
import { notificationJobs } from '../notifications.jobs'
import { registerNotificationSubscribers } from '../notifications.registry'
import { createNotification } from '../use-cases/create-notification/create-notification.use-case'

const TEST = 'system.test-notification'
const NARROW = 'system.narrow-notification'

export function useNotificationsTestDb() {
  const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
  const pool = new pg.Pool({ connectionString: DATABASE_URL })
  const db = drizzle({ client: pool })
  const user = pgTable('user', { uuid: uuid().primaryKey() })
  const tables = defineNotificationTables({ userUuid: user.uuid })
  let sender: UserUuid
  let receiver: UserUuid

  vi.stubGlobal('useRuntimeConfig', () => ({ role: 'web', databaseUrl: DATABASE_URL, jobs: { schema: 'boss', poolSize: 1 } }))

  async function createUser(subject: string): Promise<UserUuid> {
    const { rows } = await pool.query<{ uuid: UserUuid }>(
      `INSERT INTO public."user" (user_id, email) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email RETURNING uuid`,
      [subject, `${subject}@udda.local`],
    )
    return rows[0]!.uuid
  }

  async function count(query: string, values: unknown[]): Promise<number> {
    return (await pool.query<{ count: number }>(query, values)).rows[0]!.count
  }

  async function send(message: string): Promise<NotificationUuid> {
    const { notificationUuid } = await db.transaction(tx => createNotification(tx, { type: TEST, meta: { message }, createdByUserUuid: sender }))
    return notificationUuid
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

  return { pool, db, tables, TEST, NARROW, sender: () => sender, receiver: () => receiver, send, count }
}
