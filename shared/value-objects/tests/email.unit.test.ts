import { describe, expect, it } from 'vitest'
import { EmailSchema } from '../email'

describe('EmailSchema', () => {
  it('lower-cases the address', () => {
    expect(EmailSchema.parse('An.Peeters@Example.COM')).toBe('an.peeters@example.com')
  })
  it('rejects an invalid address', () => {
    expect(EmailSchema.safeParse('an.peeters').success).toBe(false)
  })
})
