import { z } from 'zod'

/** Integer amount at a given precision, ISO 4217 currency. */
export const MonetarySchema = z.object({
  amount: z.number().int(),
  currency: z.string().length(3),
  precision: z.number().int().min(0),
})
export type MonetaryDto = z.infer<typeof MonetarySchema>
