import { describe, expect, it } from 'vitest'
import { spaReturnPath } from '../oidc'

describe('spaReturnPath', () => {
  it('keeps SPA paths', () => {
    expect(spaReturnPath('/spa/contacts?search=an')).toBe('/spa/contacts?search=an')
  })
  it('refuses everything else', () => {
    for (const state of ['/contacts', '//evil.example/spa/x', '/spa//evil.example', '/spa/\\evil', 'https://evil.example', undefined, 42]) {
      expect(spaReturnPath(state)).toBe('/spa/contacts')
    }
  })
})
