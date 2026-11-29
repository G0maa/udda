import { registerCreateUserNotificationsSubscriber } from './use-cases/create-user-notifications/create-user-notifications.subscriber'
import { registerSendAppNotificationSubscriber } from './use-cases/send-app-notification/send-app-notification.subscriber'

export function registerNotificationSubscribers(): void {
  registerCreateUserNotificationsSubscriber()
  registerSendAppNotificationSubscriber()
}
