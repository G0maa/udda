import type { SearchParams } from 'typesense/lib/Typesense/Documents'
import type { ContactIndexItemDto, ContactListQuery } from '~~/server/features/contacts/contact.schemas'
import type { TypesenseContact } from '../../search/contact.collection'

const QUERY_BY = ['name', 'email', 'phone', 'city', 'country', 'postalCode', 'streetName', 'streetNumber', 'unit']

export function toSearchParams(query: ContactListQuery): SearchParams<TypesenseContact> {
  const params: SearchParams<TypesenseContact> = {
    q: query.search ?? '*',
    query_by: QUERY_BY.join(','),
    limit: query.pagination.limit,
    offset: query.pagination.offset,
  }
  if (query.filter?.isActive !== undefined) {
    params.filter_by = `isActive:=${query.filter.isActive}`
  }
  if (query.sort !== undefined) {
    params.sort_by = query.sort.map(sort => `${sort.key}:${sort.order}`).join(',')
  }
  return params
}

/** Address rebuilt from the flattened fields (null when none is set). */
export function toContactIndexItem(document: TypesenseContact): ContactIndexItemDto {
  const address = {
    placeName: null,
    placeId: null,
    country: document.country ?? null,
    countryCode: null,
    city: document.city ?? null,
    postalCode: document.postalCode ?? null,
    streetName: document.streetName ?? null,
    streetNumber: document.streetNumber ?? null,
    unit: document.unit ?? null,
    coordinates: document.coordinates === undefined ? null : { latitude: document.coordinates[0], longitude: document.coordinates[1] },
  }
  const hasAddress = Object.values(address).some(value => value !== null)

  return {
    uuid: document.id,
    isActive: document.isActive ?? false,
    name: document.name,
    email: document.email ?? null,
    phone: document.phone ?? null,
    address: hasAddress ? address : null,
  }
}
