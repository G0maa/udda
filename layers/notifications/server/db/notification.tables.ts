import { sql } from 'drizzle-orm'
import { type AnyPgColumn, foreignKey, index, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core'
import { timestamptzColumn } from '@udda/platform/server/lib/columns'

export interface NotificationTablesOptions {
  /** The app's `user.uuid` column: notifications reference the app's users. */
  userUuid: AnyPgColumn
}

export function defineNotificationTables({ userUuid }: NotificationTablesOptions) {
  const notification = pgTable('notification', {
    uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
    createdAt: timestamptzColumn('created_at').default(sql`now()`).notNull(),
    createdByUserUuid: uuid('created_by_user_uuid'),
    type: text().notNull(),
    meta: jsonb().notNull(),
  }, table => [
    foreignKey({
      columns: [table.createdByUserUuid],
      foreignColumns: [userUuid],
    }),
  ])

  const userNotification = pgTable('user_notification', {
    userUuid: uuid('user_uuid').notNull(),
    notificationUuid: uuid('notification_uuid').notNull(),
    createdAt: timestamptzColumn('created_at').default(sql`now()`).notNull(),
    readAt: timestamptzColumn('read_at'),
  }, table => [
    index('user_notification_unread_idx').on(table.userUuid, table.createdAt).where(sql`${table.readAt} IS NULL`),
    index('user_notification_notification_uuid_idx').on(table.notificationUuid),
    foreignKey({
      columns: [table.notificationUuid],
      foreignColumns: [notification.uuid],
    }),
    primaryKey({ columns: [table.userUuid, table.notificationUuid] }),
  ])

  return { notification, userNotification }
}

export type NotificationTables = ReturnType<typeof defineNotificationTables>
