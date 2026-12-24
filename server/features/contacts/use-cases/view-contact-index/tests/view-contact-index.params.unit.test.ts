import { describe, expect, it } from 'vitest'
import type { ContactUuid } from '../../../contact.schemas'
import { toContactIndexItem, toSearchParams } from '../view-contact-index.params'

const pagination = { limit: 20, offset: 40 }

describe('toSearchParams', () => {
  it('searches everything without a query', () => {
    expect(toSearchParams({ pagination })).toEqual({
      q: '*',
      query_by: 'name,email,phone,city,country,postalCode,streetName,streetNumber,unit',
      limit: 20,
      offset: 40,
    })
  })

  it('adds the search, the isActive filter and the sort', () => {
    expect(toSearchParams({ pagination, search: 'peet', filter: { isActive: 'false' }, sort: [{ key: 'name', order: 'desc' }] }))
      .toMatchObject({ q: 'peet', filter_by: 'isActive:=false', sort_by: 'name:desc' })
  })
})

describe('toContactIndexItem', () => {
  it('rebuilds the address', () => {
    expect(toContactIndexItem({ id: 'c-1' as ContactUuid, name: 'An Peeters', isActive: true, city: 'Gent', coordinates: [51.05, 3.72] })).toEqual({
      uuid: 'c-1', isActive: true, name: 'An Peeters', email: null, phone: null,
      address: { placeName: null, placeId: null, country: null, countryCode: null, city: 'Gent', postalCode: null, streetName: null, streetNumber: null, unit: null, coordinates: { latitude: 51.05, longitude: 3.72 } },
    })
  })

  it('returns no address when no address field is set', () => {
    expect(toContactIndexItem({ id: 'c-1' as ContactUuid, name: 'An' })).toMatchObject({ isActive: false, address: null })
  })
})
