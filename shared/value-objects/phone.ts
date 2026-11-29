import { parsePhoneNumberFromString } from 'libphonenumber-js/min'
import { z } from 'zod'

/** Valid international numbers, normalised to E.164. */
export const PhoneSchema = z.string().trim().transform((value, ctx) => {
  const parsed = parsePhoneNumberFromString(value)
  if (parsed === undefined || !parsed.isValid()) {
    ctx.addIssue({ code: 'custom', message: 'Invalid phone number' })
    return z.NEVER
  }
  return parsed.number
})
