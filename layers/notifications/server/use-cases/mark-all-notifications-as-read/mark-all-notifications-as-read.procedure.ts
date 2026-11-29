import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/contract'
import { authed } from '../../implementer'
import { markAllNotificationsAsRead } from './mark-all-notifications-as-read.use-case'

export const markAllNotificationsAsReadProcedure = authed.markAllAsRead
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.updateRead))
  .handler(({ context }) => markAllNotificationsAsRead(context.user.uuid))
