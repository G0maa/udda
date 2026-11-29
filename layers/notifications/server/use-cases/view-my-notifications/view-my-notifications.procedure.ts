import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/contract'
import { authed } from '../../implementer'
import { viewMyNotifications } from './view-my-notifications.use-case'

export const viewMyNotificationsProcedure = authed.list
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.readOwn))
  .handler(({ input, context }) => viewMyNotifications(context.user.uuid, {
    limit: input.limit,
    key: input.key,
    onlyUnread: input.onlyUnread === 'true',
  }))
