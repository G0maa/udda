import { reindexCollection } from '~~/layers/platform/server/lib/search/reindex'
import { useSearchClient } from '~~/layers/platform/server/lib/search/use-search-client'
import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { searchRegistration } from '../../search-collections'
import { searchRebuildJob } from './rebuild-search-collection.job'

export const searchRebuildJobHandler = defineJobHandler(searchRebuildJob, async (data) => {
  const { collection, collector } = searchRegistration(data.collection)
  const result = await reindexCollection({ client: useSearchClient(), collection, collector })
  console.info(`[search] reindex ${data.collection}: ${result.documents} documents into ${result.physicalName}`)
})
