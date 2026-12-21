import { and, eq, isNull, sql } from 'drizzle-orm'
import { useNotifications } from '../../notifications.config'

export async function markAllNotificationsAsRead(userUuid: string): Promise<void> {
  const { db, tables: { userNotification } } = useNotifications()

  await db.update(userNotification)
    .set({ readAt: sql`now()` })
    .where(and(eq(userNotification.userUuid, userUuid), isNull(userNotification.readAt)))
}
