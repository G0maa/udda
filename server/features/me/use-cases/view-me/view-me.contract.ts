import { oc } from '@orpc/contract'
import { z } from 'zod'
import { UserUuid } from '@udda/platform/shared/user.uuid'

const MeSchema = z.object({
  uuid: UserUuid,
  email: z.string().nullable(),
  permissions: z.array(z.string()),
})

export const viewMeContract = oc
  .route({ method: 'GET', path: '/me', tags: ['auth'], summary: 'Get the authenticated user' })
  .output(MeSchema)
