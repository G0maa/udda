import { toSqlExecutor } from '@udda/platform/server/lib/drizzle'
import { useEventBus } from '@udda/platform/server/lib/events/bus'
import { notificationTypeConfig, useNotifications } from '../../notifications.config'
import { userNotificationCreated } from '../../notification.events'
import { findNotification, findRecipients, insertUserNotifications } from './create-user-notifications.repository'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { NotificationUuid } from '../../../shared/notification.schemas'

const BATCH_SIZE = 500

/** One transaction per batch of 500 users. */
export async function createUserNotifications(notificationUuid: NotificationUuid): Promise<{ created: number }> {
  const { db, userUuid } = useNotifications()
  const notification = await findNotification(db, notificationUuid)

  if (notification == null) {
    throw new Error(`Notification ${notificationUuid} not found`)
  }

  const condition = notificationTypeConfig(notification.type).recipients?.(userUuid)
  let created = 0
  let after: UserUuid | null = null

  while (true) {
    const recipients = await findRecipients(db, { notification, condition, after, limit: BATCH_SIZE })

    if (recipients.length === 0) {
      break
    }

    await db.transaction(async (tx) => {
      const inserted = await insertUserNotifications(tx, { notificationUuid, userUuids: recipients })

      for (const recipient of inserted) {
        await useEventBus().emit(userNotificationCreated, { notificationUuid, userUuid: recipient }, {
          tx: toSqlExecutor(tx),
          userUuid: recipient,
          subjectId: notificationUuid,
        })
      }

      created += inserted.length
    })

    after = recipients.at(-1)!
  }

  return { created }
}
