import { oc } from '@orpc/contract'
import { z } from 'zod'
import { UserUuid } from '@udda/platform/shared/user.uuid'
import { NotificationUuid } from './notification.schemas'

/** Permissions the notification procedures require. */
export const NOTIFICATION_PERMISSIONS = {
  NOTIFICATION_READ_OWN: 'notification.read.own',
  NOTIFICATION_UPDATE_READ: 'notification.update.read',
  NOTIFICATION_SEND_TEST: 'notification.send-test',
} as const

export const NotificationSchema = z.object({
  notificationUuid: NotificationUuid,
  type: z.string(),
  message: z.string(),
  meta: z.record(z.string(), z.unknown()),
  createdByUserUuid: UserUuid.nullable(),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
})
export type NotificationDto = z.infer<typeof NotificationSchema>

export const notificationContract = {
  list: oc
    .route({ method: 'GET', path: '/v1/me/notifications', tags: ['notification'], summary: 'List my app notifications, newest first' })
    .input(z.object({
      limit: z.coerce.number().int().min(1).max(100).default(20),
      /** Opaque keyset cursor from `meta.next`. */
      key: z.string().min(1).optional(),
      onlyUnread: z.enum(['true', 'false']).optional(),
    }))
    .output(z.object({ items: z.array(NotificationSchema), meta: z.object({ next: z.string().nullable() }) })),
  unreadCount: oc
    .route({ method: 'GET', path: '/v1/me/notifications/unread-count', tags: ['notification'], summary: 'Count my unread app notifications' })
    .output(z.object({ amount: z.number().int().min(0), exceedsLimit: z.boolean() })),
  markAsRead: oc
    .route({ method: 'PATCH', path: '/v1/me/notifications/{notificationUuid}/mark-as-read', successStatus: 204, tags: ['notification'], summary: 'Mark one notification as read' })
    .input(z.object({ notificationUuid: NotificationUuid })),
  markAllAsRead: oc
    .route({ method: 'PATCH', path: '/v1/me/notifications/mark-as-read', successStatus: 204, tags: ['notification'], summary: 'Mark all my notifications as read' }),
  sendTest: oc
    .route({ method: 'POST', path: '/v1/notifications/test-notification', successStatus: 204, tags: ['notification'], summary: 'Send a test notification to every subscribed user except me' })
    .input(z.object({ message: z.string().trim().min(1).max(500) })),
}
