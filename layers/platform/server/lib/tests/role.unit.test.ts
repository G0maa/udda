import { describe, expect, it } from 'vitest'
import { parseRole } from '../role'

describe('parseRole', () => {
  it('defaults to web when unset or empty', () => {
    expect(parseRole(undefined)).toBe('web')
    expect(parseRole('')).toBe('web')
  })

  it('accepts known roles case-insensitively', () => {
    expect(parseRole('worker')).toBe('worker')
    expect(parseRole('CONSUMER')).toBe('consumer')
  })

  it('rejects unknown roles', () => {
    expect(() => parseRole('cron')).toThrowError('Unknown ROLE "cron"')
  })
})
