import { describe, expect, it } from 'vitest'
import type { ContactUuid } from '../../contact.schemas'
import { toTypesenseContact } from '../contact.collector'

const base = { uuid: 'c-1' as ContactUuid, firstName: null, lastName: null, email: null, phone: null, isActive: true, address: null }

describe('toTypesenseContact', () => {
  it('flattens a full row', () => {
    expect(toTypesenseContact({
      ...base,
      firstName: 'An',
      lastName: 'Peeters',
      email: 'an@example.com',
      phone: '+32470123456',
      isActive: false,
      address: { placeName: null, placeId: null, country: 'Belgium', countryCode: 'BE', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: 'b', coordinates: { latitude: 51.05, longitude: 3.72 } },
    })).toEqual({
      id: 'c-1', name: 'An Peeters', isActive: false, email: 'an@example.com', phone: '+32470123456',
      country: 'Belgium', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: 'b', coordinates: [51.05, 3.72],
    })
  })

  it('omits missing values', () => {
    expect(toTypesenseContact(base)).toEqual({ id: 'c-1', name: '', isActive: true })
  })

  it('builds the name from one part', () => {
    expect(toTypesenseContact({ ...base, lastName: 'Peeters' }).name).toBe('Peeters')
  })
})
