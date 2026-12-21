import { configureNotifications } from '@udda/notifications/server/notifications.config'
import { notificationTables, user } from '~~/server/db/schema'
import { useDrizzle } from '../db/drizzle'
import { notificationTypes } from '../features/notifications/notification-types'

/** The app's side of the notifications layer: database, tables, user table and types. */
export default defineNitroPlugin(() => {
  configureNotifications({ db: useDrizzle(), tables: notificationTables, userUuid: user.uuid, types: notificationTypes })
})
