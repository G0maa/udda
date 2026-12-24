import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FileUuid } from '../../files/file.schemas'
import { alive } from '../contact.repository'
import { ContactUuid } from '../contact.schemas'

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
