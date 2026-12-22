import { z } from 'zod'
import { UserUuid } from '@udda/platform/shared/user.uuid'

export const MeSchema = z.object({
  uuid: UserUuid,
  email: z.string().nullable(),
  permissions: z.array(z.string()),
})
