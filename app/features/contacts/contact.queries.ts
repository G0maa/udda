import { useQuery, useQueryCache } from '@pinia/colada'
import { realtimeTopics } from '#shared/realtime/topics'

export const CONTACTS_PER_PAGE = 20

export interface ContactListParams { search?: string, isActive?: 'true' | 'false', sort?: 'asc' | 'desc', page: number }

/** Refetches when the search sync lands: the list reads Typesense, which lags the mutations by a few seconds. */
export function useContactList(params: Ref<ContactListParams>) {
  const { $api } = useNuxtApp()
  const queryCache = useQueryCache()
  useRealtime(realtimeTopics.searchSynced('contacts'), () => queryCache.invalidateQueries({ key: ['contacts', 'list'] }))
  return useQuery({
    key: () => ['contacts', 'list', params.value],
    query: () => $api.contacts.list({
      search: params.value.search || undefined,
      filter: params.value.isActive ? { isActive: params.value.isActive } : undefined,
      sort: params.value.sort ? [{ key: 'name', order: params.value.sort }] : undefined,
      pagination: { limit: CONTACTS_PER_PAGE, offset: (params.value.page - 1) * CONTACTS_PER_PAGE },
    }),
    placeholderData: previous => previous,
  })
}

export function useContactDetail(uuid: Ref<string | null>) {
  const { $api } = useNuxtApp()
  return useQuery({
    key: () => ['contacts', 'detail', uuid.value],
    query: () => $api.contacts.get({ uuid: uuid.value! }),
    enabled: () => uuid.value !== null,
  })
}
