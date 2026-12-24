import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/notifications.permissions'
import { authed } from '../../notifications.implementer'
import { markAllNotificationsAsRead } from './mark-all-notifications-as-read.use-case'

export const markAllNotificationsAsReadProcedure = authed.markAllAsRead
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.NOTIFICATION_UPDATE_READ))
  .handler(({ context }) => markAllNotificationsAsRead(context.user.uuid))
