import { markAllNotificationsAsReadContract } from '../server/use-cases/mark-all-notifications-as-read/mark-all-notifications-as-read.contract'
import { markNotificationAsReadContract } from '../server/use-cases/mark-notification-as-read/mark-notification-as-read.contract'
import { sendTestNotificationContract } from '../server/use-cases/send-test-notification/send-test-notification.contract'
import { viewMyNotificationsContract } from '../server/use-cases/view-my-notifications/view-my-notifications.contract'
import { viewUnreadCountContract } from '../server/use-cases/view-unread-count/view-unread-count.contract'

export const notificationContract = {
  list: viewMyNotificationsContract,
  unreadCount: viewUnreadCountContract,
  markAsRead: markNotificationAsReadContract,
  markAllAsRead: markAllNotificationsAsReadContract,
  sendTest: sendTestNotificationContract,
}
