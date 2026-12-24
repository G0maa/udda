import { defineCollection } from '../../../../layers/platform/server/lib/search/collection'
import type { ContactUuid } from '../contact.schemas'

/** Flattened address, coordinates as a geopoint. */
export interface TypesenseContact {
  id: ContactUuid
  isActive?: boolean
  name: string
  email?: string
  phone?: string
  country?: string
  city?: string
  postalCode?: string
  streetName?: string
  streetNumber?: string
  unit?: string
  coordinates?: [number, number]
}

export const CONTACTS_COLLECTION = 'contacts'

export const contactCollection = defineCollection<TypesenseContact>({
  name: CONTACTS_COLLECTION,
  fields: [
    { name: 'isActive', type: 'bool', optional: true },
    { name: 'name', type: 'string', sort: true, infix: true },
    { name: 'email', type: 'string', sort: true, optional: true },
    { name: 'phone', type: 'string', sort: true, optional: true },
    { name: 'country', type: 'string', optional: true },
    { name: 'city', type: 'string', optional: true },
    { name: 'postalCode', type: 'string', optional: true },
    { name: 'streetName', type: 'string', optional: true },
    { name: 'streetNumber', type: 'string', optional: true },
    { name: 'unit', type: 'string', optional: true },
    { name: 'coordinates', type: 'geopoint', optional: true },
  ],
})
