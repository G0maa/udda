import type { ContactIndexItemDto, ContactListQuery } from '~~/server/features/contacts/contact.schemas'
import { useSearchClient } from '~~/layers/platform/server/lib/search/use-search-client'
import { CONTACTS_COLLECTION, type TypesenseContact } from '../../search/contact.collection'
import { toContactIndexItem, toSearchParams } from './view-contact-index.params'

/** The contact index is read from Typesense, not Postgres: changes appear after the sync job ran. */
export async function viewContactIndex(query: ContactListQuery): Promise<{ items: ContactIndexItemDto[], meta: { total: number, limit: number, offset: number } }> {
  const result = await useSearchClient().collections<TypesenseContact>(CONTACTS_COLLECTION).documents().search(toSearchParams(query))

  return {
    items: (result.hits ?? []).map(hit => toContactIndexItem(hit.document)),
    meta: { total: result.found, limit: query.pagination.limit, offset: query.pagination.offset },
  }
}
