import { useRuntimeConfig } from 'nuxt/server'
import type { Client } from 'typesense'
import { createSearchClient } from './client'

let client: Client | undefined

/** Imported explicitly, not auto-imported: an app without search does not install `typesense`. */
export function useSearchClient(): Client {
  const { search } = useRuntimeConfig()
  client ??= createSearchClient({ url: search.url, apiKey: search.apiKey })
  return client
}
