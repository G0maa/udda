// Job contract: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../../../layers/platform/server/lib/jobs/define'

/** Enqueued by a nightly CronJob (see `rebuild-search-collection.cron.ts`). */
export const searchRebuildJob = defineJob({
  name: 'search.rebuild',
  schema: z.object({ collection: z.string().min(1) }),
  queue: { policy: 'exclusive', retryLimit: 3, retryDelay: 10, retryBackoff: true, expireInSeconds: 900 },
  singletonKey: data => `search-rebuild-${data.collection}`,
})
