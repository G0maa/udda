import { eq, type SQL, sql } from 'drizzle-orm'
import { type NotificationsExecutor, useNotifications } from '../../notifications.config'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { NotificationUuid } from '../../../shared/notification.schemas'

export interface NotificationRow {
  uuid: NotificationUuid
  type: string
  createdByUserUuid: UserUuid | null
}

export async function findNotification(db: NotificationsExecutor, notificationUuid: NotificationUuid): Promise<NotificationRow | null> {
  const { tables: { notification } } = useNotifications()
  const [row] = await db.select({ uuid: notification.uuid, type: notification.type, createdByUserUuid: notification.createdByUserUuid })
    .from(notification)
    .where(eq(notification.uuid, notificationUuid))

  return row ?? null
}

/** Every user except the creator, narrowed by the type's `recipients` condition. Keyset on the user uuid, `limit` users per batch. */
export async function findRecipients(db: NotificationsExecutor, query: {
  notification: NotificationRow
  condition: SQL | undefined
  after: UserUuid | null
  limit: number
}): Promise<UserUuid[]> {
  const { userUuid } = useNotifications()

  const { rows } = await db.execute<{ uuid: UserUuid }>(sql`
    SELECT ${userUuid} AS uuid
    FROM ${userUuid.table}
    WHERE ${userUuid} IS DISTINCT FROM ${query.notification.createdByUserUuid}::uuid
    AND (${query.condition ?? sql`true`})
    AND (${query.after}::uuid IS NULL OR ${userUuid} > ${query.after}::uuid)
    ORDER BY ${userUuid}
    LIMIT ${query.limit}`)

  return rows.map(row => row.uuid)
}

/** Idempotent: a retried batch inserts nothing twice (PK user + notification) and returns only new rows. */
export async function insertUserNotifications(tx: NotificationsExecutor, input: {
  notificationUuid: NotificationUuid
  userUuids: UserUuid[]
}): Promise<UserUuid[]> {
  const { tables: { userNotification } } = useNotifications()
  const rows = await tx.insert(userNotification)
    .values(input.userUuids.map(userUuid => ({ userUuid, notificationUuid: input.notificationUuid })))
    .onConflictDoNothing()
    .returning({ userUuid: userNotification.userUuid })

  return rows.map(row => row.userUuid)
}
