import { useNotifications } from '../../notifications.config'
import { createNotification } from '../create-notification/create-notification.use-case'

export const TEST_NOTIFICATION_TYPE = 'system.test-notification'

/** Every user except the sender gets it. */
export async function sendTestNotification(senderUuid: string, message: string): Promise<void> {
  const { db } = useNotifications()
  await db.transaction(tx => createNotification(tx, { type: TEST_NOTIFICATION_TYPE, meta: { message }, createdByUserUuid: senderUuid }))
}
