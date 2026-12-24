import { oc } from '@orpc/contract'
import { z } from 'zod'
import { NotificationUuid } from '../../../shared/notification.schemas'

export const markNotificationAsReadContract = oc
  .route({ method: 'PATCH', path: '/v1/me/notifications/{notificationUuid}/mark-as-read', successStatus: 204, tags: ['notification'], summary: 'Mark one notification as read' })
  .input(z.object({ notificationUuid: NotificationUuid }))
