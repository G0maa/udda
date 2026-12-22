import { and, eq, isNull, sql } from 'drizzle-orm'
import { useNotifications } from '../../notifications.config'
import type { UserUuid } from '@udda/platform/shared/user.uuid'

export async function markAllNotificationsAsRead(userUuid: UserUuid): Promise<void> {
  const { db, tables: { userNotification } } = useNotifications()

  await db.update(userNotification)
    .set({ readAt: sql`now()` })
    .where(and(eq(userNotification.userUuid, userUuid), isNull(userNotification.readAt)))
}
