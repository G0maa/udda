import { describe, expect, it } from 'vitest'
import { safeReturnPath } from '../return-to'

describe('safeReturnPath', () => {
  it('keeps a same-origin path with its query', () => {
    expect(safeReturnPath('/contacts?page=2')).toBe('/contacts?page=2')
  })

  it('falls back to / for a missing value', () => {
    expect(safeReturnPath(undefined)).toBe('/')
    expect(safeReturnPath('')).toBe('/')
  })

  it('rejects anything that could leave the origin', () => {
    for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', 'evil.test', '/\tevil', ' /contacts']) {
      expect(safeReturnPath(value)).toBe('/')
    }
  })

  it('does not return to the login route itself', () => {
    expect(safeReturnPath('/auth/zitadel')).toBe('/')
  })
})
