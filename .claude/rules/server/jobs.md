---
paths:
  - 'server/**/*.job.ts'
  - 'server/**/*.cron.ts'
  - 'server/**/*.job-handler.ts'
  - 'server/**/*.job-handlers.ts'
  - 'server/jobs/**/*.ts'
  - 'layers/*/server/**/*.job.ts'
  - 'layers/*/server/**/*.job-handler.ts'
  - 'layers/*/server/jobs.ts'
  - 'layers/*/server/job-handlers.ts'
  - 'layers/platform/server/lib/jobs/**/*.ts'
---

# Background jobs (pg-boss)

A job is two files: a pure **contract** (`<name>.job.ts`) and a thin **handler**
(`<name>.job-handler.ts`). Handlers run only in the worker role (`NUXT_ROLE=worker`).

## The contract uses relative imports and package names only

```ts
// WRONG — esbuild bundles contracts into cli.mjs and does not know Nuxt aliases
import { defineJob } from '~~/layers/platform/server/lib/jobs/define'

// RIGHT — server/features/search/use-cases/sync-search-collection/sync-search-collection.job.ts
// Job contract: relative imports and package names only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../../layers/platform/server/lib/jobs/define'

export const searchSyncJob = defineJob({
  name: 'search.sync',
  schema: z.object({ collection: z.string().min(1) }),
  queue: { policy: 'stately', retryLimit: 5, retryDelay: 2, retryBackoff: true, expireInSeconds: 300 },
  singletonKey: data => `search-sync-${data.collection}`,
})
```

Why: `cli.mjs enqueue` and `cli.mjs migrate` (queue creation) import every contract through
`server/jobs/index.ts` outside Nuxt. No auto-imports either (`useRuntimeConfig` is not there).

## The handler delegates to a use case

```ts
// RIGHT — server/features/exports/use-cases/export-contacts/export-contacts.job-handler.ts
export const exportContactsJobHandler = defineJobHandler(exportContactsJob, async (data) => {
  const result = await exportContacts({ db: useDrizzle(), storage: useFileStorage(), … }, data)
  console.info(`[exports] ${data.exportUuid}: ${result}`)
})
```

Register the contract in `server/jobs/index.ts` and the handler in `server/jobs/handlers.ts`
(a layer exports both lists, like `layers/notifications/server/jobs.ts`).

## Enqueue inside the caller's transaction

Pass `{ db: tx }` to `enqueue` from a use case or subscriber. Never enqueue after the commit:
a crash in between loses the job. `startAfter` delays it (the search sync waits 2 s to batch).

## One pending run per key: `stately` + `singletonKey`

A burst of changes should queue one job, not one per change: `policy: 'stately'` with a
`singletonKey` per target (collection, export uuid, event id).

## Handlers are idempotent

A killed worker's job is retried, so every side effect must tolerate running twice:
deterministic storage keys (`exports/<exportUuid>.csv`), upserts, state checks before writes,
and the final database write in one transaction. The full-stack suite kills a worker mid-job.

## Crons are a CronJob running `cli.mjs enqueue`

No Nitro `scheduledTasks` (experimental). A schedule is a container running
`node .output/cli.mjs enqueue <job>` (compose: `cron-search-rebuild`), on an `exclusive` queue
with a `singletonKey` so overlapping runs collapse.

Why: `stately` allows one job per state, so a second run enqueued after the worker claimed the
first is queued behind it and runs again (G0maa/udda#21). `exclusive` allows one job per key
until it completes. pg-boss cannot change an existing queue's policy: a change is a new job name.
