import { defineDomainEvent } from '@udda/platform/server/lib/events/bus'

export const notificationCreated = defineDomainEvent<{ uuid: string, type: string }>('notification.created', 1, 'notification')

export const userNotificationCreated = defineDomainEvent<{
  notificationUuid: string
  userUuid: string
}>('user-notification.created', 1, 'notification')
