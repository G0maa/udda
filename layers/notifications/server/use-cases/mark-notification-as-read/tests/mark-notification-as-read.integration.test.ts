import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { NotificationUuid } from '../../../../shared/notification.schemas'
import { useNotificationsTestDb } from '../../../tests/notifications-test-setup'
import { markNotificationAsRead } from '../mark-notification-as-read.use-case'

const { receiver } = useNotificationsTestDb()

describe('mark-notification-as-read', () => {
  it('answers 404 for a notification the user did not receive', async () => {
    await expect(markNotificationAsRead(receiver(), NotificationUuid.parse(randomUUID()))).rejects.toMatchObject({ status: '404', code: 'user_notification_not_found' })
  })
})
