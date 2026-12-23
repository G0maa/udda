import type { z } from 'zod'
import type { ContactInputSchema } from '~~/server/features/contacts/contact.schemas'
import { toPrecision } from '#shared/value-objects/money'
import type { ContactValues } from './contact.repository'

/** Monetary columns: EUR at precision 4. */
export const DISCOUNT_PRECISION = 4

export function requestToContactRow(input: z.output<typeof ContactInputSchema>): ContactValues {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email?.toLocaleLowerCase() ?? null,
    phone: input.phone,
    address: input.address,
    discount: input.discount === null ? null : toPrecision(input.discount, DISCOUNT_PRECISION).amount,
    balance: input.balance,
    birthDate: input.birthDate,
    fileUuid: input.fileUuid,
    avatarUuid: input.avatarUuid,
  }
}
