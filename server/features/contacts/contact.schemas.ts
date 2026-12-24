import { z } from 'zod'
import { PhoneSchema } from '#shared/value-objects/phone'
import { EmailSchema } from '#shared/value-objects/email'
import { AddressSchema } from '#shared/schemas/address.schema'
import { MonetarySchema } from '#shared/schemas/monetary.schema'
import { FileUuid } from '../files/file.schemas'

export const ContactUuid = z.uuid().brand<'ContactUuid'>()
export type ContactUuid = z.output<typeof ContactUuid>

/** Monetary input: EUR only, precision at most 4, not negative. */
const EurSchema = MonetarySchema.extend({ currency: z.literal('EUR'), amount: z.number().int().min(0), precision: z.number().int().min(0).max(4) })

export const ContactInputSchema = z.object({
  firstName: z.string().trim().min(1).nullable(),
  lastName: z.string().trim().min(1).nullable(),
  email: EmailSchema.nullable(),
  phone: PhoneSchema.nullable(),
  address: AddressSchema.nullable(),
  discount: EurSchema.nullable(),
  balance: MonetarySchema.extend({ precision: z.number().int().min(0).max(4) }).nullable(),
  birthDate: z.iso.date().nullable(),
  fileUuid: FileUuid.nullable(),
  avatarUuid: FileUuid.nullable(),
})
