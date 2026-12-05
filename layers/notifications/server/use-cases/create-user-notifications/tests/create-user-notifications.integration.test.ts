import { describe, expect, it } from 'vitest'
import { useNotificationsTestDb } from '../../../tests/notifications-test-setup'
import { createNotification } from '../../create-notification/create-notification.use-case'
import { createUserNotifications } from '../create-user-notifications.use-case'

const { db, NARROW, sender, receiver, send, count } = useNotificationsTestDb()

describe('create-user-notifications', () => {
  it('fans out to every user except the creator, once', async () => {
    const notificationUuid = await send('Fan out')

    const first = await createUserNotifications(notificationUuid)
    const second = await createUserNotifications(notificationUuid)

    expect(second.created).toBe(0)
    expect(await count(`SELECT count(*)::int AS count FROM public.domain_event_log WHERE type = 'user-notification.created' AND subject_id = $1`, [notificationUuid])).toBe(first.created)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, receiver()])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, sender()])).toBe(0)
  })

  it('fans out only to the users a type\'s recipients condition selects', async () => {
    const { notificationUuid } = await db.transaction(tx => createNotification(tx, { type: NARROW, meta: { message: 'Narrow' }, createdByUserUuid: sender() }))

    await createUserNotifications(notificationUuid)

    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1', [notificationUuid])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM public.user_notification WHERE notification_uuid = $1 AND user_uuid = $2', [notificationUuid, receiver()])).toBe(1)
  })
})
