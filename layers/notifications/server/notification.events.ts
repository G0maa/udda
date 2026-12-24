import { defineDomainEvent } from '@udda/platform/server/lib/events/bus'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { NotificationUuid } from '../shared/notification.schemas'

const SUBJECT_TYPE = 'notification'

export const notificationCreated = defineDomainEvent<{ uuid: NotificationUuid, type: string }>('notification.created', 1, {
  type: SUBJECT_TYPE,
  id: content => content.uuid,
})

export const userNotificationCreated = defineDomainEvent<{
  notificationUuid: NotificationUuid
  userUuid: UserUuid
}>('user-notification.created', 1, {
  type: SUBJECT_TYPE,
  id: content => content.notificationUuid,
})
