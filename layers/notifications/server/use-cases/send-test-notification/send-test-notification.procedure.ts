import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/contract'
import { authed } from '../../implementer'
import { sendTestNotification } from './send-test-notification.use-case'

export const sendTestNotificationProcedure = authed.sendTest
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.sendTest))
  .handler(({ input, context }) => sendTestNotification(context.user.uuid, input.message))
