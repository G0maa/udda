import { oc } from '@orpc/contract'
import { z } from 'zod'

export const sendTestNotificationContract = oc
  .route({ method: 'POST', path: '/v1/notifications/test-notification', successStatus: 204, tags: ['notification'], summary: 'Send a test notification to every subscribed user except me' })
  .input(z.object({ message: z.string().trim().min(1).max(500) }))
