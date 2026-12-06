# Vertical Slices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every server action lives in one `use-cases/<verb>-<entity>/` folder with its triggers, single-use queries and tests; central registries import one list per feature (G0maa/udda#9).

**Architecture:** File moves and small extractions, no behaviour change. Routers become maps of `*.procedure.ts`; job contracts, handlers and subscribers are listed per feature and the central `server/jobs/*` and `server/events/subscribers.ts` spread those lists. `search` becomes its own feature; the outbound-publish handler moves into the platform layer.

**Tech Stack:** Nuxt 4 / Nitro, oRPC, Drizzle, pg-boss, Vitest projects (unit, integration, e2e).

**Spec:** `docs/superpowers/specs/2026-12-04-vertical-slices-design.md`

## Global Constraints

- Branch `refactor/vertical-slices`; one commit per task; each commit leaves `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` green, plus the suites the task names.
- Job names and queue options do not change: `search.sync`, `search.rebuild` (`exclusive`), `contacts.export`, its dead-letter queue, `outbound.publish`, `inbound-event.process`, `notifications.create-user-notifications`.
- `*.job.ts`, `<feature>.jobs.ts` and `*.cron.ts`: relative imports and package names only (bundled into `cli.mjs` by esbuild, no Nuxt aliases).
- Slices never import each other. A feature imports another feature's root files only (exception the spec names: `contact.router.ts` mounts `request-contact-export.procedure.ts`).
- Nitro-owned files (`server/api/**`, `server/plugins/**`) stay and stay one call into a slice.
- `layers/platform` imports nothing from the app.
- Test suffix picks the suite: `.test.ts` unit, `.integration.test.ts` integration, `.e2e.test.ts` e2e, `.spec.ts` full-stack (`test/fullstack/` only). `.int.test.ts` and `.unit.test.ts` disappear.
- Tests sit in a `tests/` directory beside the code they test (scope: `server/` and `layers/notifications/`; see Decisions).
- Use `git mv` for every move so blame follows (a move plus edits under ~50% similarity loses it; split extractions into a move commit only when the file keeps most of its lines — otherwise accept the loss).
- Every task greps `.claude/`, `onboarding/`, `README.md` for the paths it moves and fixes them in the same commit (`test/harness/harness.test.ts` fails on a missing path). Wording changes wait for Task 11.
- Comments: why only (`.claude/rules/comments.md`); moved comments move with their code.
- Test output through `rtk test` / `rtk err` or `tail`; iterate on touched test files only, run the full named suites once before committing.

## Decisions (taken while planning; flag in review if wrong)

1. **`createContactInTx` goes to the contacts root** (`server/features/contacts/contact.create.ts`), with `insertContact` staying in `contact.repository.ts`. Reason: `inbound/process-inbound-event` calls it, and spec rule 2/3 forbid importing another feature's slice. So `create-contact/` has no `.repository.ts` (the spec's tree shows one).
2. **`contact.sync.integration.test.ts` stays contact-specific** at `contacts/search/tests/`. It tests the contact collector against Typesense, not the search job; the `search` slice gets only the guard unit test plus the new registry unit test.
3. **Search job contracts are re-exported from `search/search.jobs.ts`** so `contacts/use-cases/sync-contact-search` imports a root file.
4. **Root keeps queries used by two slices:** `findFile` (confirm + download) stays in `file.repository.ts`.
5. **Platform, `app/`, `shared/`, `db/`, `cli/`, `scripts/` tests are not moved into `tests/`.** The spec is about server features; moving 31 platform tests is a separate change.
6. **Cron cadence:** `schedule: '0 3 * * *'` (nightly 03:00 UTC); no cadence is documented today.

## Review Focus

1. A job queued before the deploy (any name above) still finds its queue and handler after it → Task 2 pins the job-name set in `server/jobs/tests/jobs.test.ts`; Task 7 re-runs it.
2. A Nuxt alias slipping into a `.jobs.ts`/`.job.ts`/`.cron.ts` breaks `cli.mjs enqueue`/`migrate` only in the built image → `cli/cli.integration.test.ts` (runs `cli/index.ts` through tsx, which has no aliases) in Tasks 3, 7, 9.
3. A subscriber registered twice or not at all after moving into lists: a contact change must enqueue exactly one `search.sync` and one `outbound.publish` → e2e `contacts-search` and `outbound` in Tasks 3 and 7.
4. The unit project picking up `*.e2e.test.ts` (its `server/**/*.test.ts` glob matches) and trying to build the app → Task 1 step checks `pnpm test:unit` lists no e2e file.
5. `search.sync` for an unknown collection must still fail (dead-letter) instead of syncing nothing → Task 3 unit test on `searchRegistration('nope')`.

---

### Task 1: Test suffixes and `vitest.config.ts` [Haiku]

**Files:**
- Modify: `vitest.config.ts`, `.claude/rules/tests.md` (suite table only)
- Rename (`git mv`):
  - `server/features/exports/use-cases/fail-contact-export/tests/fail-contact-export.use-case.int.test.ts` → `…/fail-contact-export.use-case.integration.test.ts`
  - `server/features/inbound/use-cases/process-inbound-event/tests/process-inbound-event.use-case.int.test.ts` → `…/process-inbound-event.use-case.integration.test.ts`
  - `layers/notifications/server/notifications.int.test.ts` → `layers/notifications/server/notifications.integration.test.ts`
  - `layers/notifications/server/use-cases/view-my-notifications/notification-key.unit.test.ts` → `…/view-my-notifications/tests/notification-key.test.ts` (fix its relative import)
  - every `test/e2e/<name>.test.ts` → `test/e2e/<name>.e2e.test.ts` (api, contacts, contacts-search, exports, files, inbound, notifications, outbound, realtime, ssr)

- [ ] **Step 1: Renames** — one shell loop for `test/e2e`, `git mv` for the rest.
- [ ] **Step 2: `vitest.config.ts`** — unit `exclude` adds `'**/*.e2e.test.ts'` and drops `'**/*.int.test.ts'`; integration `include` drops `'**/*.int.test.ts'`; e2e `include` becomes `['**/*.e2e.test.ts']` (keep its `exclude` of `node_modules` and `test/fixtures/**`).
- [ ] **Step 3: tests rule table** — e2e row file column becomes `` `*.e2e.test.ts` in `<feature>/tests/`, `test/e2e/` for cross-feature flows ``; unit/integration rows say `` in `tests/` beside the code ``. Fix any `.int.test`/`test/e2e/*.test.ts` path in `.claude/`, `onboarding/`, `README.md`.
- [ ] **Step 4: Verify**

Run: `rtk test pnpm test:unit` → PASS, and `pnpm vitest list --project unit | grep -c e2e` → `0`.
Run: `rtk test pnpm vitest list --project e2e` → the 10 renamed files; `pnpm vitest list --project integration | grep -c 'int.test'` → `0`.
Run: `rtk test pnpm test:integration` and `rtk test pnpm test:e2e` → PASS (same counts as main).

- [ ] **Step 5: Commit** `test: name suites by suffix (.integration, .e2e) and drop .int/.unit`

### Task 2: Outbound-publish handler into the platform layer [Haiku]

**Files:**
- Move: `server/features/contacts/integration/outbound-publish.job-handler.ts` → `layers/platform/server/lib/outbound/outbound-publish.job-handler.ts` (imports become relative: `./outbound-publish.job`, `../broker`, `./publisher`, `../jobs/worker`)
- Modify: `server/jobs/handlers.ts` (import from the layer via `~~/layers/platform/server/lib/outbound/outbound-publish.job-handler`)
- Create: `server/jobs/tests/jobs.test.ts`

**Interfaces:** Produces `outboundPublishJobHandler` at `layers/platform/server/lib/outbound/outbound-publish.job-handler.ts`.

- [ ] **Step 1: Pin the job set (passes now; guards Tasks 3 and 7)**

```ts
import { describe, expect, it } from 'vitest'
import { deadLetterQueueName } from '../../../layers/platform/server/lib/jobs/define'
import { jobs } from '..'

describe('job list', () => {
  it('keeps every job name across the refactor', () => {
    expect(jobs.map(job => job.name).sort()).toEqual([
      'contacts.export', deadLetterQueueName('contacts.export'), 'inbound-event.process', 'notifications.create-user-notifications',
      'outbound.publish', 'search.rebuild', 'search.sync',
    ].sort())
  })
})
```

- [ ] **Step 2: Move the handler**, update `server/jobs/handlers.ts`.
- [ ] **Step 3: Verify** — `rtk test pnpm test:unit`; `node scripts/prove-outside-layer.mjs both` → passes; `rtk test pnpm vitest run --project e2e test/e2e/outbound.e2e.test.ts` → PASS.
- [ ] **Step 4: Commit** `refactor: move the outbound-publish handler next to its contract in the platform layer`

### Task 3: `search` feature and contacts subscribers [Sonnet]

**Files:**
- Create `server/features/search/`:
  - `search-collections.ts` — `export interface SearchRegistration { collection: CollectionDefinition<{ id: string }>, collector: Collector<{ id: string }> }` and `export function searchRegistration(name: string): SearchRegistration` (body = today's `registration()` from `search.job-handlers.ts`, same error `Unknown search collection: ${name}`, imports `contactCollection`/`contactCollector` from `../contacts/search/…`)
  - `search.jobs.ts` — `export { SEARCH_SYNC_DELAY_SECONDS, searchSyncJob } from './use-cases/sync-search-collection/sync-search-collection.job'`, `export { searchRebuildJob } from …`, `export const searchJobs = [searchSyncJob, searchRebuildJob] as const` (relative imports only)
  - `search.job-handlers.ts` — `export const searchJobHandlers = [searchSyncJobHandler, searchRebuildJobHandler]`
  - `use-cases/sync-search-collection/`: `sync-search-collection.job.ts` (moved `search-sync.job.ts`, fix the `../` depth to `define`), `sync-search-collection.guard.ts` (moved `search-sync.guard.ts`), `sync-search-collection.job-handler.ts` (`searchSyncJobHandler` + `reindexActive` from today's file), `tests/sync-search-collection.guard.test.ts` (moved)
  - `use-cases/rebuild-search-collection/`: `rebuild-search-collection.job.ts` (moved `search-rebuild.job.ts`), `rebuild-search-collection.job-handler.ts` (`searchRebuildJobHandler`)
  - `tests/search-collections.test.ts`
- Create `server/features/contacts/`:
  - `use-cases/sync-contact-search/sync-contact-search.subscriber.ts` — `registerSyncContactSearchSubscriber(): void` (the loop now inline in `server/events/subscribers.ts`, with its comment; imports from `../../../search/search.jobs`)
  - `use-cases/publish-contact-events/publish-contact-events.subscriber.ts` — moved `integration/contact-integration.subscriber.ts`, function renamed `registerPublishContactEventsSubscriber`; `OUTBOUND_SOURCE`, `contactSubject` keep their names
  - `contact.subscribers.ts` — `registerContactSubscribers(): void` calling both
- Delete: `server/features/contacts/search/search.job-handlers.ts`, `search-sync.*`, `search-rebuild.job.ts`, `server/features/contacts/integration/`
- Modify: `server/jobs/index.ts`, `server/jobs/handlers.ts` (spread `searchJobs` / `searchJobHandlers`), `server/events/subscribers.ts` (calls `registerContactSubscribers()` and `registerNotifyExportSubscriber()`), `test/support/jobs.ts` and any test importing the moved files (`rtk proxy grep -rln "search-sync\|search-rebuild\|contact-integration" server test layers cli`)

**Interfaces:** Produces `searchJobs`, `searchJobHandlers`, `searchSyncJob`, `searchRebuildJob`, `SEARCH_SYNC_DELAY_SECONDS` (from `search/search.jobs.ts`), `searchRegistration(name)`, `registerContactSubscribers()`.

- [ ] **Step 1: Failing registry test** in `server/features/search/tests/search-collections.test.ts`:

```ts
it('fails a job for a collection the app does not keep', () => {
  expect(() => searchRegistration('nope')).toThrow('Unknown search collection: nope')
})
```
(The known-name path builds a collector from `useDrizzle()`; the contacts e2e and `contact.sync` integration tests cover it.)

- [ ] **Step 2:** `rtk test pnpm vitest run --project unit server/features/search` → FAIL (module not found).
- [ ] **Step 3: Moves and extractions** per the file list.
- [ ] **Step 4: Verify** — unit PASS (incl. `server/jobs/tests/jobs.test.ts`); `rtk test pnpm vitest run --project integration cli/ server/features/contacts/search` → PASS; `rtk test pnpm vitest run --project e2e test/e2e/contacts-search.e2e.test.ts test/e2e/outbound.e2e.test.ts` → PASS.
- [ ] **Step 5: Commit** `refactor: search feature owns search.sync/search.rebuild; contacts subscribers become slices`

### Task 4: Contacts queries into slices [Sonnet]

**Files:**
- Create: `server/db/utc-now.ts` — `export const utcNow` with the comment now above it in `contact.repository.ts` (generalised: "UTC `timestamp(3) without time zone` columns")
- Modify: `server/features/contacts/contact.repository.ts` — keeps `ContactRow`, `ContactValues`, exported `alive(uuid)`, `insertContact`; imports `utcNow`
- Modify: `server/features/exports/use-cases/request-contact-export/request-contact-export.repository.ts` — import `utcNow`, drop its copy and the `(see contact.repository.ts)` comment
- Create: `server/features/contacts/contact.create.ts` — `createContactInTx(tx: DrizzleTx, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }>` moved from `create-contact.use-case.ts` (which keeps `createContact` calling it)
- Modify: `server/features/inbound/use-cases/process-inbound-event/process-inbound-event.use-case.ts` — import from `../../../contacts/contact.create`
- Create: `use-cases/view-contact-detail/view-contact-detail.repository.ts` (`findContact`), `use-cases/update-contact/update-contact.repository.ts` (`updateContactRow`), `use-cases/delete-contact/delete-contact.repository.ts` (`softDeleteContact`) — bodies moved verbatim
- Tests (split `contact.repository.integration.test.ts`, keep its pool/`empty` setup in each file; seed rows with root `insertContact`, read rows back with `db.select().from(schema.contact)` where the old test used another slice's query):
  - `contacts/tests/contact.repository.integration.test.ts`: `round-trips every field`, `writes UTC timestamps whatever the session time zone` (insert only; assert `createdAt`/`updatedAt` as today)
  - `update-contact/tests/update-contact.integration.test.ts`: `updates and reports a missing row`
  - `delete-contact/tests/delete-contact.integration.test.ts`: `soft-deletes a contact once` (true, then false, row has `deletedAt`)
  - `view-contact-detail/tests/view-contact-detail.integration.test.ts`: `hides soft-deleted contacts` (`findContact` → null after `softDelete` via a direct `UPDATE`)
- Move into `tests/`: `contact.mappers.test.ts` → `contacts/tests/`; `search/contact.collector.test.ts` and `search/contact.sync.integration.test.ts` → `contacts/search/tests/`; `view-contact-index.params.test.ts` → `view-contact-index/tests/`

**Interfaces:** Produces `utcNow` (`server/db/utc-now.ts`), `alive`, `createContactInTx` (`contacts/contact.create.ts`).

- [ ] **Step 1: Write the four split test files** importing the slice repositories that do not exist yet; delete the old file.
- [ ] **Step 2:** `rtk test pnpm vitest run --project integration server/features/contacts` → FAIL (missing modules).
- [ ] **Step 3: Extract** the repositories, `utc-now.ts`, `contact.create.ts`; move the unit tests.
- [ ] **Step 4: Verify** — unit PASS; `rtk test pnpm test:integration` → PASS; `rtk test pnpm vitest run --project e2e test/e2e/inbound.e2e.test.ts test/e2e/contacts.e2e.test.ts` → PASS. Path fixes: `.claude/rules/comments.md` and `.claude/rules/server/repository.md` quote `utcNow` from `contact.repository.ts` → point at `server/db/utc-now.ts`; `tests.md` cites `contact.repository.integration.test.ts` and `contact.sync.integration.test.ts` → new paths.
- [ ] **Step 5: Commit** `refactor: contacts queries live in their slices; utcNow in server/db`

### Task 5: Contacts and exports procedures [Sonnet]

**Files:**
- Create one `<slice>.procedure.ts` per route, pattern of `layers/notifications/server/use-cases/mark-notification-as-read/mark-notification-as-read.procedure.ts` (`authed` from `../../../implementer`, `useDrizzle` from `../../../../db/drizzle`), handler bodies copied from today's routers:
  - `contacts/use-cases/view-contact-index/view-contact-index.procedure.ts` → `viewContactIndexProcedure`
  - `create-contact/create-contact.procedure.ts` → `createContactProcedure`
  - `view-contact-detail/view-contact-detail.procedure.ts` → `viewContactDetailProcedure`
  - `update-contact/update-contact.procedure.ts` → `updateContactProcedure`
  - `delete-contact/delete-contact.procedure.ts` → `deleteContactProcedure`
  - `exports/use-cases/request-contact-export/request-contact-export.procedure.ts` → `requestContactExportProcedure`
  - `exports/use-cases/view-export/view-export.procedure.ts` → `viewExportProcedure`
- Modify: `contacts/contact.router.ts` (`list`, `create`, `get`, `update`, `delete`, `export` → the procedures), `exports/export.router.ts` (`get: viewExportProcedure`)
- Modify: `.claude/rules/server/procedure.md` globs — add `'server/features/**/*.procedure.ts'`

- [ ] **Step 1: Write the procedures and routers.** The contract types catch a wrong mapping; there is no new unit to test.
- [ ] **Step 2: Verify** — `pnpm typecheck`; unit PASS (harness: the new glob matches); `rtk test pnpm vitest run --project e2e test/e2e/contacts.e2e.test.ts test/e2e/exports.e2e.test.ts test/e2e/api.e2e.test.ts` → PASS.
- [ ] **Step 3: Commit** `refactor: contacts and exports routes are slice procedures`

### Task 6: `files` slices and `me` [Sonnet]

**Files:**
- Create: `files/use-cases/create-file/create-file.procedure.ts` (`createFileProcedure`), `create-file.repository.ts` (`insertFile`); `confirm-file-upload/confirm-file-upload.procedure.ts` (`confirmFileUploadProcedure`), `confirm-file-upload.repository.ts` (`confirmFileUpload`); `download-file/download-file.procedure.ts` (`downloadFileProcedure`)
- Modify: `files/file.repository.ts` keeps `FileRow`, `alive`, `findFile`, `findFiles`, `confirmedFileExists`; `files/file.router.ts` maps the procedures
- Tests (split `file.repository.integration.test.ts`, seed with a direct `db.insert(schema.file)` in slices that do not own `insertFile`):
  - `files/tests/file.repository.integration.test.ts`: `reports an unknown file` (findFile part), `hides soft-deleted files`, `finds several files at once`, plus `confirmedFileExists` cases as today
  - `create-file/tests/create-file.integration.test.ts`: `round-trips a new file as unconfirmed`
  - `confirm-file-upload/tests/confirm-file-upload.integration.test.ts`: `confirms an upload with its blur hash`, `reports an unknown file` (confirm part)
- Create: `me/use-cases/view-me/view-me.use-case.ts` (`viewMe(user: AuthUser)`, today's `getMe`), `view-me.procedure.ts` (`viewMeProcedure = authed.me.get.handler(({ context }) => viewMe(context.user))`); create `me/me.router.ts` as `export const meRouter = { get: viewMeProcedure }` (replacing today's file); `server/features/router.ts` uses `me: meRouter`

- [ ] **Step 1: Write the split tests**; run `rtk test pnpm vitest run --project integration server/features/files` → FAIL.
- [ ] **Step 2: Extract** repositories and procedures; `me` slice.
- [ ] **Step 3: Verify** — unit, `rtk test pnpm test:integration` PASS; `rtk test pnpm vitest run --project e2e test/e2e/files.e2e.test.ts test/e2e/api.e2e.test.ts test/e2e/ssr.e2e.test.ts` → PASS.
- [ ] **Step 4: Commit** `refactor: files and me routes are slices with their own queries`

### Task 7: Per-feature job and subscriber lists; `users` tests [Haiku]

**Files:**
- Create: `exports/exports.jobs.ts` (`exportJobs = [exportContactsJob, failContactExportJob] as const`, relative imports), `exports/exports.job-handlers.ts` (`exportJobHandlers`), `exports/exports.subscribers.ts` (`registerExportSubscribers()` calling `registerNotifyExportSubscriber()`)
- Create: `inbound/inbound.jobs.ts` (`inboundJobs = [processInboundEventJob] as const`), `inbound/inbound.job-handlers.ts` (`inboundJobHandlers`)
- Modify: `server/jobs/index.ts` → `[...searchJobs, ...exportJobs, outboundPublishJob, ...inboundJobs, ...notificationJobs] as const`; `server/jobs/handlers.ts` → `[...searchJobHandlers, ...exportJobHandlers, outboundPublishJobHandler, ...inboundJobHandlers, ...notificationJobHandlers]`; `server/events/subscribers.ts` → `registerContactSubscribers(); registerExportSubscribers()` and no other import
- Move: `exports/csv.test.ts` → `exports/tests/csv.test.ts`; `users/auth-caches.test.ts`, `users/user-resolver.integration.test.ts` → `users/tests/`

- [ ] **Step 1: Write the lists and rewire the registries.**
- [ ] **Step 2: Verify** — unit PASS (incl. `server/jobs/tests/jobs.test.ts`); `rtk test pnpm vitest run --project integration cli/ server/features/users server/features/exports server/features/inbound` → PASS; `rtk test pnpm test:e2e` → PASS. Check: `grep -c "use-cases" server/jobs/index.ts server/jobs/handlers.ts server/events/subscribers.ts` → all `0`.
- [ ] **Step 3: Commit** `refactor: central job and subscriber registries list features, not use cases`

### Task 8: Notifications layer tests [Sonnet]

**Files:**
- Create: `layers/notifications/server/tests/notifications-test-setup.ts` — the shared part of today's integration test (pool, `db`, `user` table, `TEST`/`NARROW` types, `useRuntimeConfig` stub, `createUser`, `count`, `send`, `beforeAll`/`beforeEach`/`afterAll` hooks) exported as `useNotificationsTestDb(): { pool, db, tables, TEST, NARROW, sender(): string, receiver(): string, send(message): Promise<string>, count(query, values) }`, registering the hooks when called at file top level
- Split `layers/notifications/server/notifications.integration.test.ts` (delete it):
  - `use-cases/create-notification/tests/create-notification.integration.test.ts`: `creates the notification, its domain event and the fan-out job in the caller transaction`, `creates nothing when the caller rolls back`, `refuses a type the app did not configure`
  - `use-cases/create-user-notifications/tests/create-user-notifications.integration.test.ts`: `fans out to every user except the creator, once`, `fans out only to the users a type's recipients condition selects`
  - `use-cases/view-my-notifications/tests/view-my-notifications.integration.test.ts`: `lists, counts and marks notifications as read for one user`, `pages through notifications created within the same millisecond (cursor keeps microseconds)`
  - `use-cases/mark-notification-as-read/tests/mark-notification-as-read.integration.test.ts`: `answers 404 for a notification the user did not receive`
- Move: `layers/notifications/server/db/columns.test.ts` → `layers/notifications/server/db/tests/columns.test.ts`
- Move: `test/e2e/notifications.e2e.test.ts` → `layers/notifications/server/tests/notifications.e2e.test.ts`; its `../support/*`, `./fixtures`, `./role-process`, `./setup-app` imports become `~~/test/support/*`, `~~/test/e2e/*`

- [ ] **Step 1: Split** (test bodies verbatim; the files run serially, so one shared hook set per file is safe).
- [ ] **Step 2: Verify** — `rtk test pnpm vitest run --project integration layers/notifications` → 8 tests PASS; `rtk test pnpm vitest run --project e2e layers/notifications` → PASS; unit PASS.
- [ ] **Step 3: Commit** `test: notifications layer tests per slice; its e2e file moves into the layer`

### Task 9: `.cron.ts` and its harness check [Sonnet]

**Files:**
- Create: `server/features/search/use-cases/rebuild-search-collection/rebuild-search-collection.cron.ts` (relative imports only):

```ts
export const rebuildContactsSearchCron = { job: searchRebuildJob, data: { collection: 'contacts' }, schedule: '0 3 * * *' } as const
```
  Move the `cron-search-rebuild` doc comment from the job contract here.
- Modify: `test/harness/harness.test.ts` — new `it('matches every .cron.ts with a cron-* compose service', …)`: for each tracked `**/*.cron.ts`, `await import` it, take every exported `{ job, data, schedule }`; parse `docker-compose.yaml` services named `cron-*` with `/^ {2}(cron-[\w-]+):[\s\S]*?command: \['node', '\.output\/cli\.mjs', 'enqueue', '([^']+)', '([^']+)'\]/gm`; expect the sets `{ job.name, JSON.stringify(data) }` and `{ name, JSON.parse(dataArg) re-stringified }` to be equal (both directions: no cron without a service, no service without a cron).
- Modify: `.claude/rules/server/jobs.md` globs add `'server/**/*.cron.ts'`.

- [ ] **Step 1: Write the harness test first**; `rtk test pnpm vitest run --project unit test/harness` → FAIL (no cron for `cron-search-rebuild`).
- [ ] **Step 2: Add the `.cron.ts`**; re-run → PASS. Sanity: change `data` to `{ collection: 'x' }` locally → FAIL, then revert.
- [ ] **Step 3: Verify** — unit PASS; `rtk test pnpm vitest run --project integration cli/` → PASS.
- [ ] **Step 4: Commit** `feat: crons are .cron.ts files beside their job, checked against compose`

### Task 10: Single-feature e2e files into their features [Haiku]

**Files (`git mv`, then imports `../support/*` → `~~/test/support/*`, `./fixtures|./role-process|./setup-app` → `~~/test/e2e/*`):**
- `test/e2e/contacts.e2e.test.ts` → `server/features/contacts/tests/contacts.e2e.test.ts`
- `test/e2e/contacts-search.e2e.test.ts` → `server/features/contacts/tests/contacts-search.e2e.test.ts`; its `root` becomes `fileURLToPath(new URL('../../../../', import.meta.url))`
- `test/e2e/files.e2e.test.ts` → `server/features/files/tests/files.e2e.test.ts`
- `test/e2e/exports.e2e.test.ts` → `server/features/exports/tests/exports.e2e.test.ts`
- `test/e2e/` keeps `api`, `inbound`, `outbound`, `realtime`, `ssr` and the helpers.

- [ ] **Step 1: Moves and import fixes** (one `sed` over the four files).
- [ ] **Step 2: Verify** — `pnpm typecheck` (Nuxt's server tsconfig now covers these files); `rtk test pnpm test:e2e` → same test count as Task 7, run time not above main's ~97 s plus noise; unit PASS.
- [ ] **Step 3: Commit** `test: single-feature e2e files live in their feature`

### Task 11: Rules, skill, quests and agent docs for the new conventions [Sonnet]

**Files:** `.claude/rules/server/{use-case,procedure,repository,jobs,events,search}.md`, `.claude/rules/tests.md`, `.claude/skills/full-stack-feature/SKILL.md`, `onboarding/quests/{03-repository,04-use-cases,05-permissions,06-events,08-tests,side-csv-export,side-search,side-webhook,side-reminders}.md` (those that teach file placement), `.claude/CLAUDE.md` layout table.

Content to land (WRONG/RIGHT examples from the moved contacts code, ≤120 lines per rule):
- `use-case.md`: slice = folder per action; trigger suffixes `.procedure.ts`, `.job.ts` + `.job-handler.ts`, `.cron.ts`, `.subscriber.ts`; slices never import each other; shared code → feature root. WRONG: a query in `contact.repository.ts` with one caller; RIGHT: `update-contact/update-contact.repository.ts`.
- `procedure.md`: router is a map of procedures (WRONG: inline `.handler` in `contact.router.ts` as before Task 5; RIGHT: `create-contact.procedure.ts`).
- `repository.md`: root repository holds only shared types/filters/queries (`ContactRow`, `alive`, `insertContact`); `utcNow` from `server/db/utc-now.ts`.
- `jobs.md`: per-feature `<feature>.jobs.ts` / `.job-handlers.ts`; central lists spread them; `.cron.ts` + compose `cron-*` service, checked by the harness.
- `events.md`: `<feature>.subscribers.ts` with `register<Feature>Subscribers()`.
- `search.md`: collection + collector in the owning feature's `search/`; registration in `server/features/search/search-collections.ts`.
- `tests.md`: `tests/` beside the code; suffix table (from Task 1) and the e2e location rule.
- Skill steps: where each file of a new feature goes, in slice order.
- `.claude/CLAUDE.md` layout row for `server/features/<feature>/`: `use-cases/<verb>-<entity>/` (procedure, use case, repository, job, cron, subscriber, `tests/`), root `<entity>.router.ts`, `<feature>.jobs.ts`, `.job-handlers.ts`, `.subscribers.ts`, shared repository/mappers/errors/events.

- [ ] **Step 1: Edit** the files above.
- [ ] **Step 2: Verify** — `rtk test pnpm vitest run --project unit test/harness` → PASS (paths exist, globs match, ≤120 lines); `pnpm lint`.
- [ ] **Step 3: Commit** `docs: rules, skill and quests describe vertical slices`

### Task 12: Whole-branch check

- [ ] **Step 1:** `pnpm lint && pnpm typecheck`; `rtk test pnpm test:unit`; `rtk test pnpm test:integration`; `rtk test pnpm test:e2e`; `node scripts/prove-outside-layer.mjs both` — all PASS.
- [ ] **Step 2: Done-when greps** —
  `git ls-files 'server/**/*.test.ts' 'layers/notifications/**/*.test.ts' | grep -v '/tests/'` → empty;
  `rtk proxy grep -rn "\.handler(" server/features --include='*.router.ts'` → empty;
  `git ls-files '*.int.test.ts' '*.unit.test.ts'` → empty.
- [ ] **Step 3: Cherry-pick check** — ask the user for the todos player repo path, then in a throwaway branch there: `git cherry-pick main..refactor/vertical-slices` → no conflicts (abort and report otherwise).
- [ ] **Step 4:** Opus whole-branch review, then push and open the PR (`Closes #9`) when the user asks.
