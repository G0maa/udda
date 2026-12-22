import { z } from 'zod'

export const MeSchema = z.object({
  uuid: z.uuid(),
  email: z.string().nullable(),
  permissions: z.array(z.string()),
})
