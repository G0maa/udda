import { defineNotificationTables } from '@udda/notifications/server/db/notification.tables'
import { user } from '../users/user.table'

// The notifications layer owns these table definitions; the app owns the user table and the migrations.
export const notificationTables = defineNotificationTables({ userUuid: user.uuid })
export const { notification, userNotification } = notificationTables
