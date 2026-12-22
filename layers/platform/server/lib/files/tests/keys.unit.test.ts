import { describe, expect, it } from 'vitest'
import { fileStorageKey } from '../keys'

describe('fileStorageKey', () => {
  it('builds <env>/<uuid>.<suffix>', () => {
    expect(fileStorageKey({ env: 'development', fileUuid: 'f1', mimeType: 'image/png' })).toBe('development/f1.png')
  })
  it('appends the variant label', () => {
    expect(fileStorageKey({ env: 'production', fileUuid: 'f1', mimeType: 'image/jpeg', variantLabel: 'thumb' })).toBe('production/f1-thumb.jpeg')
  })
})
