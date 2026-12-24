import { defineDomainEvent } from '@udda/platform/server/lib/events/bus'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { NotificationUuid } from '../shared/notification.schemas'

export const notificationCreated = defineDomainEvent<{ uuid: NotificationUuid, type: string }>('notification.created', 1, 'notification')

export const userNotificationCreated = defineDomainEvent<{
  notificationUuid: NotificationUuid
  userUuid: UserUuid
}>('user-notification.created', 1, 'notification')
