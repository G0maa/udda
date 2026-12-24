import { requirePermissions } from '@udda/platform/server/lib/api/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../../shared/notifications.permissions'
import { authed } from '../../notifications.implementer'
import { sendTestNotification } from './send-test-notification.use-case'

export const sendTestNotificationProcedure = authed.sendTest
  .use(requirePermissions(NOTIFICATION_PERMISSIONS.NOTIFICATION_SEND_TEST))
  .handler(({ input, context }) => sendTestNotification(context.user.uuid, input.message))
