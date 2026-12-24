import { markAllNotificationsAsReadProcedure } from './use-cases/mark-all-notifications-as-read/mark-all-notifications-as-read.procedure'
import { markNotificationAsReadProcedure } from './use-cases/mark-notification-as-read/mark-notification-as-read.procedure'
import { sendTestNotificationProcedure } from './use-cases/send-test-notification/send-test-notification.procedure'
import { viewMyNotificationsProcedure } from './use-cases/view-my-notifications/view-my-notifications.procedure'
import { viewUnreadCountProcedure } from './use-cases/view-unread-count/view-unread-count.procedure'
import { registerCreateUserNotificationsSubscriber } from './use-cases/create-user-notifications/create-user-notifications.subscriber'
import { registerSendAppNotificationSubscriber } from './use-cases/send-app-notification/send-app-notification.subscriber'
import { createUserNotificationsJobHandler } from './use-cases/create-user-notifications/create-user-notifications.job-handler'

export const notificationRouter = {
  list: viewMyNotificationsProcedure,
  unreadCount: viewUnreadCountProcedure,
  markAsRead: markNotificationAsReadProcedure,
  markAllAsRead: markAllNotificationsAsReadProcedure,
  sendTest: sendTestNotificationProcedure,
}

export function registerNotificationSubscribers(): void {
  registerCreateUserNotificationsSubscriber()
  registerSendAppNotificationSubscriber()
}

/** Worker role only; the app adds these to its handler list. */
export const notificationJobHandlers = [createUserNotificationsJobHandler]
