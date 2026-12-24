import type { z } from 'zod'
import { PhoneSchema } from '#shared/value-objects/phone'
import type { FileUuid } from '../../files/file.schemas'
import type { ContactInputSchema } from '../contact.schemas'

type EveryField<T> = { [K in keyof T]-?: NonNullable<T[K]> }

/** Typed so that a new input field fails typecheck until it has a value here. */
export function contactWithEveryField(fileUuid: FileUuid, avatarUuid: FileUuid): EveryField<z.output<typeof ContactInputSchema>> {
  return {
    firstName: 'An',
    lastName: 'Peeters',
    email: 'an.peeters@example.com',
    phone: PhoneSchema.parse('+32470123456'),
    address: { placeName: null, placeId: null, country: 'Belgium', countryCode: 'BE', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: null, coordinates: null },
    discount: { amount: 1250, currency: 'EUR', precision: 2 },
    balance: { amount: 990, currency: 'USD', precision: 2 },
    birthDate: '1990-05-17',
    fileUuid,
    avatarUuid,
  }
}
