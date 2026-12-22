import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { NotificationDto } from '../../../shared/notifications.contract'
import { notificationTypeConfig, useNotifications } from '../../notifications.config'
import { decodeNotificationKey, encodeNotificationKey } from './notification-key'
import type { UserUuid } from '@udda/platform/shared/user.uuid'

export interface ViewMyNotificationsQuery {
  limit: number
  key?: string
  onlyUnread?: boolean
}

export async function viewMyNotifications(userUuid: UserUuid, query: ViewMyNotificationsQuery): Promise<{ items: NotificationDto[], meta: { next: string | null } }> {
  const { db, tables: { notification, userNotification } } = useNotifications()
  const cursor = query.key == null ? null : decodeNotificationKey(query.key)

  const rows = await db.select({
    notificationUuid: notification.uuid,
    type: notification.type,
    meta: notification.meta,
    createdByUserUuid: notification.createdByUserUuid,
    createdAt: notification.createdAt,
    // The keyset cursor takes the raw driver value: it is what Postgres compares.
    createdAtKey: sql<string>`${notification.createdAt}`,
    readAt: userNotification.readAt,
  })
    .from(userNotification)
    .innerJoin(notification, eq(notification.uuid, userNotification.notificationUuid))
    .where(and(
      eq(userNotification.userUuid, userUuid),
      query.onlyUnread === true ? isNull(userNotification.readAt) : undefined,
      cursor == null ? undefined : sql`(${notification.createdAt}, ${notification.uuid}) < (${cursor.createdAt}::timestamptz, ${cursor.uuid}::uuid)`,
    ))
    .orderBy(desc(notification.createdAt), desc(notification.uuid))
    .limit(query.limit + 1)

  const page = rows.slice(0, query.limit)
  const last = page.at(-1)

  return {
    items: page.map((row) => {
      const meta = row.meta as Record<string, unknown>

      return {
        notificationUuid: row.notificationUuid,
        type: row.type,
        message: notificationTypeConfig(row.type).message(meta),
        meta,
        createdByUserUuid: row.createdByUserUuid,
        createdAt: row.createdAt,
        readAt: row.readAt ?? null,
      }
    }),
    meta: { next: rows.length > query.limit && last != null ? encodeNotificationKey({ createdAt: last.createdAtKey, uuid: last.notificationUuid }) : null },
  }
}
