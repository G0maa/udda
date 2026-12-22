import { describe, expect, it } from 'vitest'
import { searchRegistration } from '../search-collections'

describe('searchRegistration', () => {
  it('fails a job for a collection the app does not keep', () => {
    expect(() => searchRegistration('nope')).toThrow('Unknown search collection: nope')
  })
})
