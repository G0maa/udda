import { realtimeTopics } from '#shared/realtime/topics'
import { syncCollection } from '~~/layers/platform/server/lib/search/sync'
import { useSearchClient } from '~~/layers/platform/server/lib/search/use-search-client'
import { publish } from '~~/layers/platform/server/lib/realtime/publish'
import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { toSqlExecutor, useDrizzle } from '../../../../db/drizzle'
import { searchRegistration } from '../../search-collections'
import { searchRebuildJob } from '../../search.jobs'
import { syncUnlessReindexing } from './sync-search-collection.guard'
import { searchSyncJob } from './sync-search-collection.job'

async function reindexActive(collection: string): Promise<boolean> {
  const { rows } = await usePg().query(
    `SELECT 1 FROM ${useRuntimeConfig().jobs.schema}.job WHERE name = $1 AND state = 'active' AND data->>'collection' = $2 LIMIT 1`,
    [searchRebuildJob.name, collection],
  )
  return rows.length > 0
}

export const searchSyncJobHandler = defineJobHandler(searchSyncJob, async (data) => {
  const { collection, collector } = searchRegistration(data.collection)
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
