import { and, eq, sql } from 'drizzle-orm'
import { useNotifications } from '../../notifications.config'
import { UserNotificationNotFoundError } from '../../notification.errors'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { NotificationUuid } from '../../../shared/notification.schemas'

export async function markNotificationAsRead(userUuid: UserUuid, notificationUuid: NotificationUuid): Promise<void> {
  const { db, tables: { userNotification } } = useNotifications()
  const rows = await db.update(userNotification)
    .set({ readAt: sql`coalesce(${userNotification.readAt}, now())` })
    .where(and(eq(userNotification.userUuid, userUuid), eq(userNotification.notificationUuid, notificationUuid)))
    .returning({ notificationUuid: userNotification.notificationUuid })

  if (rows.length === 0) {
    throw new UserNotificationNotFoundError()
  }
}
