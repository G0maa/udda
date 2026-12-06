import { describe, expect, it } from 'vitest'
import { useNotificationsTestDb } from '../../../tests/notifications-test-setup'
import { createUserNotifications } from '../../create-user-notifications/create-user-notifications.use-case'
import { markAllNotificationsAsRead } from '../../mark-all-notifications-as-read/mark-all-notifications-as-read.use-case'
import { markNotificationAsRead } from '../../mark-notification-as-read/mark-notification-as-read.use-case'
import { viewUnreadCount } from '../../view-unread-count/view-unread-count.use-case'
import { viewMyNotifications } from '../view-my-notifications.use-case'

const { pool, TEST, sender, receiver, send } = useNotificationsTestDb()

describe('view-my-notifications', () => {
  it('lists, counts and marks notifications as read for one user', async () => {
    const older = await send('Older')
    await createUserNotifications(older)
    const newer = await send('Newer')
    await createUserNotifications(newer)

    const page1 = await viewMyNotifications(receiver(), { limit: 1 })
    expect(page1.items.map(item => item.message)).toEqual(['Newer'])
    expect(page1.items[0]!.createdAt).toMatch(/Z$/)
    expect(page1.meta.next).not.toBeNull()
    const page2 = await viewMyNotifications(receiver(), { limit: 1, key: page1.meta.next! })
    expect(page2.items.map(item => item.message)).toEqual(['Older'])
    expect(page2.meta.next).toBeNull()

    expect(await viewUnreadCount(receiver())).toEqual({ amount: 2, exceedsLimit: false })
    await markNotificationAsRead(receiver(), newer)
    expect(await viewUnreadCount(receiver())).toEqual({ amount: 1, exceedsLimit: false })
    expect((await viewMyNotifications(receiver(), { limit: 10, onlyUnread: true })).items.map(item => item.message)).toEqual(['Older'])
    await markAllNotificationsAsRead(receiver())
    expect(await viewUnreadCount(receiver())).toEqual({ amount: 0, exceedsLimit: false })
  })

  it('pages through notifications created within the same millisecond (cursor keeps microseconds)', async () => {
    const at = async (createdAt: string, message: string): Promise<void> => {
      const { rows } = await pool.query<{ uuid: string }>(
        `INSERT INTO public.notification (created_at, type, meta, created_by_user_uuid) VALUES ($1, $2, $3, $4) RETURNING uuid`,
        [createdAt, TEST, { message }, sender()],
      )
      await pool.query(`INSERT INTO public.user_notification (user_uuid, notification_uuid) VALUES ($1, $2)`, [receiver(), rows[0]!.uuid])
    }
    await at('2030-01-01 00:00:00.123456+00', 'Later in the millisecond')
    await at('2030-01-01 00:00:00.123100+00', 'Earlier in the millisecond')

    const page1 = await viewMyNotifications(receiver(), { limit: 1 })
    const page2 = await viewMyNotifications(receiver(), { limit: 1, key: page1.meta.next! })

    expect([...page1.items, ...page2.items].map(item => item.message)).toEqual(['Later in the millisecond', 'Earlier in the millisecond'])
    expect(page1.items[0]!.createdAt).toBe('2030-01-01T00:00:00.123Z')
  })
})
