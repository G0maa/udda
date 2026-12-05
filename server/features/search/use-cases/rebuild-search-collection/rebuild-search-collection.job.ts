// Job contract: relative imports and package names only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../../../layers/platform/server/lib/jobs/define'

/** Enqueued by the CronJob stand-in `cron-search-rebuild` (`cli.mjs enqueue search.rebuild '{"collection":"contacts"}'`). */
export const searchRebuildJob = defineJob({
  name: 'search.rebuild',
  schema: z.object({ collection: z.string().min(1) }),
  queue: { policy: 'exclusive', retryLimit: 3, retryDelay: 10, retryBackoff: true, expireInSeconds: 900 },
  singletonKey: data => `search-rebuild-${data.collection}`,
})
