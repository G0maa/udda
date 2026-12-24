import { oc } from '@orpc/contract'
import { z } from 'zod'

export const viewUnreadCountContract = oc
  .route({ method: 'GET', path: '/v1/me/notifications/unread-count', tags: ['notification'], summary: 'Count my unread app notifications' })
  .output(z.object({ amount: z.number().int().min(0), exceedsLimit: z.boolean() }))
