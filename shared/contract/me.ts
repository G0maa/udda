import { oc } from '@orpc/contract'
import { z } from 'zod'

export const MeSchema = z.object({
  uuid: z.uuid(),
  email: z.string().nullable(),
  permissions: z.array(z.string()),
})

export const meContract = {
  get: oc
    .route({ method: 'GET', path: '/me', tags: ['auth'], summary: 'Get the authenticated user' })
    .output(MeSchema),
}
