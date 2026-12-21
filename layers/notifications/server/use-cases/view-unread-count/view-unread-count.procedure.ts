import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/notifications.contract'
import { authed } from '../../notifications.implementer'
import { viewUnreadCount } from './view-unread-count.use-case'

export const viewUnreadCountProcedure = authed.unreadCount
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.readOwn))
  .handler(({ context }) => viewUnreadCount(context.user.uuid))
