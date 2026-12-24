import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import type { ContactInputSchema } from '~~/server/features/contacts/contact.schemas'
import { requestToContactRow } from '../contact.mappers'
import type { FileUuid } from '../../files/file.schemas'

const emptyInput: z.output<typeof ContactInputSchema> = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

describe('requestToContactRow', () => {
  it('lower-cases the email', () => {
    expect(requestToContactRow({ ...emptyInput, email: 'An.Peeters@Example.COM' }).email).toBe('an.peeters@example.com')
  })

  it('stores the discount as an amount at precision 4', () => {
    expect(requestToContactRow({ ...emptyInput, discount: { amount: 1250, currency: 'EUR', precision: 2 } }).discount).toBe(125000)
  })

  it('passes nulls through', () => {
    expect(requestToContactRow(emptyInput)).toEqual(emptyInput)
  })

  it('passes file references through to the row values', () => {
    const values = requestToContactRow({ ...emptyInput, fileUuid: 'f-1' as FileUuid, avatarUuid: 'a-1' as FileUuid })
    expect(values).toMatchObject({ fileUuid: 'f-1', avatarUuid: 'a-1' })
  })
})
