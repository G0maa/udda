import { realtimeTopics } from '#shared/realtime/topics'
import type { Collector, CollectionDefinition } from '~~/layers/platform/server/lib/search/collection'
import { reindexCollection } from '~~/layers/platform/server/lib/search/reindex'
import { syncCollection } from '~~/layers/platform/server/lib/search/sync'
import { useSearchClient } from '~~/layers/platform/server/lib/search/use-search-client'
import { publish } from '~~/layers/platform/server/lib/realtime/publish'
import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { toSqlExecutor, useDrizzle } from '../../../db/drizzle'
import { contactCollection } from './contact.collection'
import { contactCollector } from './contact.collector'
import { searchRebuildJob } from './search-rebuild.job'
import { syncUnlessReindexing } from './search-sync.guard'
import { searchSyncJob } from './search-sync.job'

interface SearchRegistration { collection: CollectionDefinition<{ id: string }>, collector: Collector<{ id: string }> }

/** The collections this app keeps in Typesense. Unknown names fail the job (it ends in the dead-letter queue). */
function registration(name: string): SearchRegistration {
  const registrations: Record<string, () => SearchRegistration> = {
    contacts: () => ({ collection: contactCollection, collector: contactCollector(useDrizzle()) }),
  }
  const register = registrations[name]
  if (register === undefined) {
    throw new Error(`Unknown search collection: ${name}`)
  }
  return register()
}

async function reindexActive(collection: string): Promise<boolean> {
  const { rows } = await usePg().query(
    `SELECT 1 FROM ${useRuntimeConfig().jobs.schema}.job WHERE name = $1 AND state = 'active' AND data->>'collection' = $2 LIMIT 1`,
    [searchRebuildJob.name, collection],
  )
  return rows.length > 0
}

export const searchSyncJobHandler = defineJobHandler(searchSyncJob, async (data) => {
  const { collection, collector } = registration(data.collection)
  const result = await syncUnlessReindexing({
    reindexActive: () => reindexActive(data.collection),
    requeue: async (seconds) => { await enqueue(searchSyncJob, data, { startAfter: seconds }) },
    sync: () => syncCollection({ client: useSearchClient(), db: toSqlExecutor(useDrizzle()), collection, collector }),
  })
  console.info(`[search] sync ${data.collection}: ${result}`)
  if (result === 'synced') {
    await publish(toSqlExecutor(useDrizzle()), realtimeTopics.searchSynced(data.collection), { collection: data.collection })
  }
})

export const searchRebuildJobHandler = defineJobHandler(searchRebuildJob, async (data) => {
  const { collection, collector } = registration(data.collection)
  const result = await reindexCollection({ client: useSearchClient(), collection, collector })
  console.info(`[search] reindex ${data.collection}: ${result.documents} documents into ${result.physicalName}`)
})
