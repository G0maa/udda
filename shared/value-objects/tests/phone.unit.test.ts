import { describe, expect, it } from 'vitest'
import { PhoneSchema } from '../phone'

describe('PhoneSchema', () => {
  it('normalises to E.164', () => {
    expect(PhoneSchema.parse('+32 470 12 34 56')).toBe('+32470123456')
  })
  it('rejects invalid numbers', () => {
    expect(PhoneSchema.safeParse('12345').success).toBe(false)
  })
})
