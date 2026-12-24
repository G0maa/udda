import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/notifications.permissions'
import { authed } from '../../notifications.implementer'
import { viewMyNotifications } from './view-my-notifications.use-case'

export const viewMyNotificationsProcedure = authed.list
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.NOTIFICATION_READ_OWN))
  .handler(({ input, context }) => viewMyNotifications(context.user.uuid, {
    limit: input.limit,
    key: input.key,
    onlyUnread: input.onlyUnread === 'true',
  }))
