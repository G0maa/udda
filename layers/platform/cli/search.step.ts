import { createSearchClient } from '../server/lib/search/client'
import type { CollectionDefinition } from '../server/lib/search/collection'
import { ensureCollection } from '../server/lib/search/reindex'
import { requireEnv } from './command'
import type { MigrateStep } from './migrate.command'

/** The `migrate` step for Typesense collections: the alias and a first physical collection are created when missing. */
export function searchCollectionsStep(collections: readonly CollectionDefinition<{ id: string }>[]): MigrateStep {
  return async (env) => {
    const client = createSearchClient({ url: requireEnv(env, 'NUXT_SEARCH_URL'), apiKey: requireEnv(env, 'NUXT_SEARCH_API_KEY') })
    for (const collection of collections) {
      await ensureCollection(client, collection)
    }
    return `search: ${collections.map(collection => collection.name).join(', ')}`
  }
}
