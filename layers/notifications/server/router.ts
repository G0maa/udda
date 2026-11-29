import { markAllNotificationsAsReadProcedure } from './use-cases/mark-all-notifications-as-read/mark-all-notifications-as-read.procedure'
import { markNotificationAsReadProcedure } from './use-cases/mark-notification-as-read/mark-notification-as-read.procedure'
import { sendTestNotificationProcedure } from './use-cases/send-test-notification/send-test-notification.procedure'
import { viewMyNotificationsProcedure } from './use-cases/view-my-notifications/view-my-notifications.procedure'
import { viewUnreadCountProcedure } from './use-cases/view-unread-count/view-unread-count.procedure'

export const notificationRouter = {
  list: viewMyNotificationsProcedure,
  unreadCount: viewUnreadCountProcedure,
  markAsRead: markNotificationAsReadProcedure,
  markAllAsRead: markAllNotificationsAsReadProcedure,
  sendTest: sendTestNotificationProcedure,
}
