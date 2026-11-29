// Job contract: relative imports and package names only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../../layers/platform/server/lib/jobs/define'

/** Enqueued by the CronJob stand-in `cron-search-reindex` (`cli.mjs enqueue search.reindex '{"collection":"contacts"}'`). */
export const searchReindexJob = defineJob({
  name: 'search.reindex',
  schema: z.object({ collection: z.string().min(1) }),
  queue: { policy: 'stately', retryLimit: 3, retryDelay: 10, retryBackoff: true, expireInSeconds: 900 },
  singletonKey: data => `search-reindex-${data.collection}`,
})
