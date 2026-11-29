import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/contract'
import { authed } from '../../implementer'
import { markNotificationAsRead } from './mark-notification-as-read.use-case'

export const markNotificationAsReadProcedure = authed.markAsRead
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.updateRead))
  .handler(({ input, context }) => markNotificationAsRead(context.user.uuid, input.notificationUuid))
