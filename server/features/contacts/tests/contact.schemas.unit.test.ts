import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FileUuid } from '../../files/file.schemas'
import { alive } from '../contact.repository'
import { ContactInputSchema, ContactUuid } from '../contact.schemas'
import { contactWithEveryField } from './contact-fixtures'

describe('ContactUuid', () => {
  it('accepts a uuid and rejects anything else', () => {
    const uuid = randomUUID()
    expect(ContactUuid.parse(uuid)).toBe(uuid)
    expect(ContactUuid.safeParse('c-1').success).toBe(false)
  })

  it('does not accept another entity\'s uuid', () => {
    const fileUuid = FileUuid.parse(randomUUID())
    // @ts-expect-error a file's uuid is not a contact's
    alive(fileUuid)
    // @ts-expect-error neither is an unchecked string
    alive('c-1')
  })
})

describe('ContactInputSchema', () => {
  it('strips columns a client may not set', () => {
    const input = contactWithEveryField(FileUuid.parse(randomUUID()), FileUuid.parse(randomUUID()))
    expect(ContactInputSchema.parse({ ...input, uuid: randomUUID(), createdAt: '2020-01-01T00:00:00.000Z', deletedAt: null })).toEqual(input)
  })
})
