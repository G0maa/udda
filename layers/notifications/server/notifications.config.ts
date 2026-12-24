import type { SQL } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type { NotificationTables } from './db/notification.tables'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the layer works on the app's database object, whatever its schema type is
export type NotificationsDb = NodePgDatabase<any>
/** What use cases accept: the database or a transaction. */
export type NotificationsExecutor = Pick<NotificationsDb, 'select' | 'insert' | 'update' | 'delete' | 'execute'>
/** What a use case that emits an event needs. */
export type NotificationsTx = Parameters<Parameters<NotificationsDb['transaction']>[0]>[0]

export interface NotificationTypeConfig {
  message: (meta: Record<string, unknown>) => string
  /** An extra condition ANDed into the recipient query; it receives the app's `user.uuid` column. */
  recipients?: (userUuid: AnyPgColumn) => SQL
}

export interface NotificationsOptions<TType extends string = string> {
  db: NotificationsDb
  tables: NotificationTables
  /** The app's `user.uuid` column (recipients are read from the app's user table). */
  userUuid: AnyPgColumn
  types: Readonly<Record<TType, NotificationTypeConfig>>
}

let options: NotificationsOptions | undefined

/** Called once by the app in a Nitro plugin. */
export function configureNotifications<TType extends string>(value: NotificationsOptions<TType>): void {
  options = value
}

export function useNotifications(): NotificationsOptions {
  if (options === undefined) {
    throw new Error('Notifications are not configured. Call configureNotifications() in a Nitro plugin.')
  }

  return options
}

export function notificationTypeConfig(type: string): NotificationTypeConfig {
  const config = (useNotifications().types as Readonly<Record<string, NotificationTypeConfig | undefined>>)[type]

  if (config === undefined) {
    throw new Error(`Unknown notification type "${type}"`)
  }

  return config
}
