import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/notifications.permissions'
import { authed } from '../../notifications.implementer'
import { markNotificationAsRead } from './mark-notification-as-read.use-case'

export const markNotificationAsReadProcedure = authed.markAsRead
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.NOTIFICATION_UPDATE_READ))
  .handler(({ input, context }) => markNotificationAsRead(context.user.uuid, input.notificationUuid))
