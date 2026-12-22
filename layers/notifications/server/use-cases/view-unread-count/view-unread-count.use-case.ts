import { and, eq, isNull, sql } from 'drizzle-orm'
import { useNotifications } from '../../notifications.config'
import type { UserUuid } from '@udda/platform/shared/user.uuid'

/** The bell shows "99+": counting stops past the limit. */
const UNREAD_LIMIT = 99

export async function viewUnreadCount(userUuid: UserUuid): Promise<{ amount: number, exceedsLimit: boolean }> {
  const { db, tables: { userNotification } } = useNotifications()
  const rows = await db.select({ one: sql`1` })
    .from(userNotification)
    .where(and(eq(userNotification.userUuid, userUuid), isNull(userNotification.readAt)))
    .limit(UNREAD_LIMIT + 1)

  return { amount: Math.min(rows.length, UNREAD_LIMIT), exceedsLimit: rows.length > UNREAD_LIMIT }
}
