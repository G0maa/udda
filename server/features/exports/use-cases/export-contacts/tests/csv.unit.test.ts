import { describe, expect, it } from 'vitest'
import { toCsv } from '../csv'

describe('toCsv', () => {
  it('writes a header and quotes fields that need it', () => {
    expect(toCsv([{ uuid: 'u1', firstName: 'An, "the" baker', email: null }], ['uuid', 'firstName', 'email']))
      .toBe('uuid,firstName,email\r\nu1,"An, ""the"" baker",\r\n')
  })
  it('guards against formula injection', () => {
    expect(toCsv([{ name: '=HYPERLINK("x")' }], ['name'])).toBe('name\r\n"\'=HYPERLINK(""x"")"\r\n')
  })
})
