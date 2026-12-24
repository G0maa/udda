import { oc } from '@orpc/contract'

export const markAllNotificationsAsReadContract = oc
  .route({ method: 'PATCH', path: '/v1/me/notifications/mark-as-read', successStatus: 204, tags: ['notification'], summary: 'Mark all my notifications as read' })
