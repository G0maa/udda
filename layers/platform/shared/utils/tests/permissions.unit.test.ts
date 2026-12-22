import { describe, expect, it } from 'vitest'
import { ALL_PERMISSIONS, hasAnyPermission } from '../permissions'

describe('hasAnyPermission', () => {
  it('passes when nothing is required', () => {
    expect(hasAnyPermission([], [])).toBe(true)
  })

  it('passes with all_permissions', () => {
    expect(hasAnyPermission([ALL_PERMISSIONS], ['contact.write'])).toBe(true)
  })

  it('passes when any required permission is granted', () => {
    expect(hasAnyPermission(['contact.read'], ['contact.write', 'contact.read'])).toBe(true)
  })

  it('fails when none is granted', () => {
    expect(hasAnyPermission(['contact.read'], ['contact.write'])).toBe(false)
  })
})
