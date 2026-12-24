import { describe, expect, it } from 'vitest'
import type { ContactDetailDto } from '#shared/app.contract'
import { contactFormSchema, fileSlotUuid, toContactCreateInput, toContactForm, toContactUpdateInput } from '../contactForm'
import type { ContactUuid } from '~~/server/features/contacts/contact.schemas'
import type { FileUuid } from '~~/server/features/files/file.schemas'

const valid = { firstName: 'An', lastName: 'Peeters', email: '', phone: '', isActive: true }

const detail: ContactDetailDto = {
  uuid: 'c-1' as ContactUuid,
  createdAt: '2026-10-18T09:00:00.000Z',
  updatedAt: '2026-10-18T09:00:00.000Z',
  isActive: false,
  firstName: 'An',
  lastName: 'Peeters',
  email: 'an@example.com',
  phone: '+32470123456',
  address: null,
  discount: { amount: 125000, currency: 'EUR', precision: 4 },
  balance: null,
  birthDate: '1990-05-17',
  file: { uuid: 'f-1' as FileUuid, name: 'cv.pdf', mimeType: 'application/pdf' },
  avatar: { uuid: 'a-1' as FileUuid, name: 'me.png', mimeType: 'image/png', url: 'http://s3/a-1', blurHash: null, variants: [] },
}

describe('contact form', () => {
  it('maps empty strings to null', () => {
    expect(toContactCreateInput(contactFormSchema.parse(valid), { fileUuid: null, avatarUuid: null })).toEqual({
      firstName: 'An', lastName: 'Peeters', email: null, phone: null,
      address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
    })
  })

  it('requires a first and a last name', () => {
    expect(contactFormSchema.safeParse({ ...valid, firstName: '' }).success).toBe(false)
    expect(contactFormSchema.safeParse({ ...valid, lastName: ' ' }).success).toBe(false)
  })

  it('checks the email and the phone number when they are filled in', () => {
    expect(contactFormSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false)
    expect(contactFormSchema.safeParse({ ...valid, phone: '12345' }).success).toBe(false)
    expect(contactFormSchema.safeParse({ ...valid, phone: '+32 470 12 34 56' }).success).toBe(true)
  })

  it('round-trips a detail and keeps the fields the form does not edit', () => {
    const form = toContactForm(detail)
    expect(form).toEqual({ firstName: 'An', lastName: 'Peeters', email: 'an@example.com', phone: '+32470123456', isActive: false })

    expect(toContactUpdateInput('c-1', contactFormSchema.parse(form), { fileUuid: 'f-1', avatarUuid: null }, detail)).toMatchObject({
      uuid: 'c-1', isActive: false, fileUuid: 'f-1', avatarUuid: null, discount: detail.discount, birthDate: '1990-05-17', address: null, balance: null,
    })
  })

  it('takes the uuid of an existing file and nothing for an empty slot', () => {
    expect(fileSlotUuid({ uuid: 'f-1', name: 'cv.pdf' })).toBe('f-1')
    expect(fileSlotUuid(null)).toBeNull()
  })
})
