import { describe, expect, it } from 'vitest'
import { useNotificationsTestDb } from '../../../tests/notifications-test-setup'
import { createNotification } from '../create-notification.use-case'

const { db, TEST, sender, send, count } = useNotificationsTestDb()

describe('create-notification', () => {
  it('creates the notification, its domain event and the fan-out job in the caller transaction', async () => {
    const notificationUuid = await send('Hello')

    expect(await count('SELECT count(*)::int AS count FROM public.notification WHERE uuid = $1', [notificationUuid])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM public.domain_event_log WHERE type = 'notification.created' AND subject_id = $1`, [notificationUuid])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'notifications.create-user-notifications' AND data->>'notificationUuid' = $1`, [notificationUuid])).toBe(1)
  })

  it('creates nothing when the caller rolls back', async () => {
    const before = await count('SELECT count(*)::int AS count FROM public.notification', [])

    await expect(db.transaction(async (tx) => {
      await createNotification(tx, { type: TEST, meta: { message: 'x' }, createdByUserUuid: sender() })
      throw new Error('rollback')
    })).rejects.toThrow('rollback')

    expect(await count('SELECT count(*)::int AS count FROM public.notification', [])).toBe(before)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'notifications.create-user-notifications'`, [])).toBe(0)
  })

  it('refuses a type the app did not configure', async () => {
    const before = await count('SELECT count(*)::int AS count FROM public.notification', [])

    await expect(db.transaction(tx => createNotification(tx, { type: 'unknown.type', meta: {}, createdByUserUuid: sender() })))
      .rejects.toThrow('Unknown notification type "unknown.type"')

    expect(await count('SELECT count(*)::int AS count FROM public.notification', [])).toBe(before)
  })
})
