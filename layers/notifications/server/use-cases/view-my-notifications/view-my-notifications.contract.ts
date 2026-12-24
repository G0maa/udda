import { oc } from '@orpc/contract'
import { z } from 'zod'
import { UserUuid } from '@udda/platform/shared/user.uuid'
import { NotificationUuid } from '../../../shared/notification.schemas'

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

export const viewMyNotificationsContract = oc
  .route({ method: 'GET', path: '/v1/me/notifications', tags: ['notification'], summary: 'List my app notifications, newest first' })
  .input(z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    /** Opaque keyset cursor from `meta.next`. */
    key: z.string().min(1).optional(),
    onlyUnread: z.enum(['true', 'false']).optional(),
  }))
  .output(z.object({ items: z.array(NotificationSchema), meta: z.object({ next: z.string().nullable() }) }))
