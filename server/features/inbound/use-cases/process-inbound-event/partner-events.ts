import { z } from 'zod'
import { PhoneSchema } from '#shared/value-objects/phone'
import { EmailSchema } from '#shared/value-objects/email'

/** The partner events the app understands (CloudEvent `type` → `data` schema). */
export const PARTNER_CONTACT_CREATED = 'partner.contact.created'
export const PartnerContactCreatedSchema = z.object({
  firstName: z.string().trim().min(1).nullable(),
  lastName: z.string().trim().min(1).nullable(),
  email: EmailSchema.nullable(),
  phone: PhoneSchema.nullable(),
})
