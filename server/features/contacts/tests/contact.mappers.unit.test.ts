import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import type { ContactCreateSchema } from '~~/server/features/contacts/contact.schemas'
import { contactRowToDetailResponse, requestToContactRow } from '../contact.mappers'
import type { FileRow } from '../../files/file.repository'
import type { ContactRow } from '../contact.repository'
import type { ContactUuid } from '../contact.uuid'
import type { FileUuid } from '../../files/file.uuid'

const emptyInput: z.output<typeof ContactCreateSchema> = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

const noFiles = { file: null, avatar: null }

const emptyRow: ContactRow = {
  uuid: 'c-1' as ContactUuid, createdAt: '2026-10-18T09:00:00.000Z', updatedAt: '2026-10-18T09:00:00.000Z', deletedAt: null, isActive: true,
  firstName: null, lastName: null, email: null, phone: null, fileUuid: null, avatarUuid: null, discount: null, birthDate: null, balance: null, address: null,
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
})

describe('contactRowToDetailResponse', () => {
  it('maps the discount back to an EUR amount at precision 4', () => {
    expect(contactRowToDetailResponse({ ...emptyRow, discount: 125000 }, noFiles).discount).toEqual({ amount: 125000, currency: 'EUR', precision: 4 })
  })

  it('passes nulls through', () => {
    expect(contactRowToDetailResponse(emptyRow, noFiles)).toMatchObject({ discount: null, balance: null, address: null, birthDate: null })
  })
})

describe('file references', () => {
  it('passes file references through to the row values', () => {
    const values = requestToContactRow({ ...emptyInput, fileUuid: 'f-1' as FileUuid, avatarUuid: 'a-1' as FileUuid })
    expect(values).toMatchObject({ fileUuid: 'f-1', avatarUuid: 'a-1' })
  })

  it('maps the file and the presigned avatar onto the detail', () => {
    const avatar = { uuid: 'a-1' as FileUuid, name: 'me.png', mimeType: 'image/png' as const, url: 'http://s3/a-1', blurHash: null, variants: [] }
    const fileRow = { uuid: 'f-1', name: 'cv.pdf', mimeType: 'application/pdf' as const } as FileRow
    const dto = contactRowToDetailResponse({ ...emptyRow, fileUuid: 'f-1' as FileUuid, avatarUuid: 'a-1' as FileUuid }, { file: fileRow, avatar })
    expect(dto.file).toEqual({ uuid: 'f-1', name: 'cv.pdf', mimeType: 'application/pdf' })
    expect(dto.avatar).toEqual(avatar)
    expect(dto).not.toHaveProperty('fileUuid')
  })
})
