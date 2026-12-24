---
paths:
  - 'server/**/*.job.ts'
  - 'server/**/*.cron.ts'
  - 'server/**/*.job-handler.ts'
  - 'server/features/**/*.registry.ts'
  - 'server/**/*.jobs.ts'
  - 'server/jobs/**/*.ts'
  - 'layers/*/server/**/*.job.ts'
  - 'layers/*/server/**/*.job-handler.ts'
  - 'layers/*/server/*.jobs.ts'
  - 'layers/*/server/*.registry.ts'
  - 'layers/platform/server/lib/jobs/**/*.ts'
---

# Background jobs (pg-boss)

A job is two files in the slice that owns it: a pure **contract** (`<action>.job.ts`) and a thin
**handler** (`<action>.job-handler.ts`). Handlers run only in the worker role (`NUXT_ROLE=worker`).

## The contract uses relative imports, package names and `#shared` only

```ts
// WRONG — esbuild bundles contracts into cli.mjs and does not know Nuxt's `~~/`
import { defineJob } from '~~/layers/platform/server/lib/jobs/define'

// RIGHT — server/features/search/use-cases/sync-search-collection/sync-search-collection.job.ts
// Job contracts: relative imports, package names and `#shared` only (bundled into cli.mjs).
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
`server/jobs/app.jobs.ts` outside Nuxt. No auto-imports either (`useRuntimeConfig` is not there).
The same holds for `<feature>.jobs.ts` and `*.cron.ts`. `#shared` works because the root `package.json`
maps it under `imports`, which esbuild and `tsx` follow. A layer has its own `package.json`, so it doesn't
work in a layer's job contracts.

## The handler delegates to a use case

```ts
// RIGHT — server/features/exports/use-cases/export-contacts/export-contacts.job-handler.ts (run by the worker only)
export const exportContactsJobHandler = defineJobHandler(exportContactsJob, async (data) => {
  const result = await exportContacts({ db: useDrizzle(), storage: useFileStorage(), … }, data)
  console.info(`[exports] ${data.exportUuid}: ${result}`)
})
```

## Each feature lists its own jobs; the central files spread the lists

```ts
// WRONG — server/jobs/app.jobs.ts imports one file per use case
import { exportContactsJob } from '../features/exports/use-cases/export-contacts/export-contacts.job'

// RIGHT — server/features/search/search.jobs.ts, and search.registry.ts for the handlers
export const searchJobs = [searchSyncJob, searchRebuildJob] as const
// server/jobs/app.jobs.ts: [...searchJobs, ...exportJobs, outboundPublishJob, ...inboundJobs, ...notificationJobs]
```

Why: a new job touches its feature's lists, not the central files. Contracts and handlers are apart because
`cli.mjs` bundles the contracts, and a registry would pull the server into it. `server/jobs/app.jobs.ts` and
`server/jobs/app.job-handlers.ts` hold only feature lists (a layer exports both, like
`layers/notifications/server/notifications.jobs.ts`). A job that has no feature, like `outbound.publish`, sits
beside its platform code (`layers/platform/server/lib/outbound/outbound-publish.job-handler.ts`).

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

```ts
// RIGHT — server/features/search/use-cases/rebuild-search-collection/rebuild-search-collection.cron.ts
export const rebuildContactsSearchCron = { job: searchRebuildJob, data: { collection: 'contacts' }, schedule: '0 3 * * *' } as const
```

A `.cron.ts` sits beside the job it enqueues. Compose has no scheduler, so `schedule` documents the
cadence; `test/harness/harness.unit.test.ts` fails when a `.cron.ts` has no `cron-*` compose service with
the same job and data.

Why: `stately` allows one job per state, so a second run enqueued after the worker claimed the
first is queued behind it and runs again (G0maa/udda#21). `exclusive` allows one job per key
until it completes. pg-boss cannot change an existing queue's policy: a change is a new job name.
