import type { Collector, CollectionDefinition } from '~~/layers/platform/server/lib/search/collection'
import { useDrizzle } from '../../db/drizzle'
import { contactCollection } from '../contacts/search/contact.collection'
import { contactCollector } from '../contacts/search/contact.collector'

export interface SearchRegistration { collection: CollectionDefinition<{ id: string }>, collector: Collector<{ id: string }> }

/** The collections this app keeps in Typesense. Unknown names fail the job (it ends in the dead-letter queue). */
export function searchRegistration(name: string): SearchRegistration {
  const registrations: Record<string, () => SearchRegistration> = {
    contacts: () => ({ collection: contactCollection, collector: contactCollector(useDrizzle()) }),
  }
  const register = registrations[name]
  if (register === undefined) {
    throw new Error(`Unknown search collection: ${name}`)
  }
  return register()
}
