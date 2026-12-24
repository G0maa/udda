// Job contract: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../../../layers/platform/server/lib/jobs/define'

export const searchSyncJob = defineJob({
  name: 'search.sync',
  schema: z.object({ collection: z.string().min(1) }),
  // Stately + singleton per collection: a burst of contact changes queues one sync, not one per change.
  queue: { policy: 'stately', retryLimit: 5, retryDelay: 2, retryBackoff: true, expireInSeconds: 300 },
  singletonKey: data => `search-sync-${data.collection}`,
})

/** Changes in the next 2 s join the queued sync. */
export const SEARCH_SYNC_DELAY_SECONDS = 2
