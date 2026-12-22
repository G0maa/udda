# Test layout design

Issue #29 (sub-issue of #3). Builds on #28 (PR #32, feature-local layout); branch `refactor/test-layout` is stacked on `refactor/feature-local-layout`.

## Intent

One rule for where a test lives and what it is called, so a player or an agent cannot put a test somewhere wrong or somewhere it never runs:

- the suffix names the suite, for every suite: `.unit.test.ts`, `.integration.test.ts`, `.e2e.test.ts` (and `.spec.ts` for Playwright);
- every test sits in a `tests/` folder beside the code it covers;
- a test of one use case sits in that slice's `use-cases/<verb>-<entity>/tests/`; only code shared across slices (repositories, mappers, feature-root helpers) is tested from `<feature>/tests/`;
- behaviour that is not any use case's business (the event log, the OpenAPI listing) is tested once, generically, not per feature.

## Findings that shaped it

- **Point (4), tests that don't run: none in udda.** `vitest list` collects all 78 tracked `*.test.ts`; Playwright takes the 9 `test/fullstack/*.spec.ts`. The report came from the todos player repo, where `shared/contract/contract.test.ts` sits directly in `shared/contract/` rather than in `tests/`; the unit project does collect it. It was a placement problem, not a dead test.
- **The real risk moves with the rename.** Today the unit project is "everything not `.integration`/`.e2e`", so a misnamed file runs in the wrong suite. With `include: ['**/*.unit.test.ts']`, a misnamed file matches no project and silently never runs. The harness must therefore reject any `*.test.ts` without a suite suffix (see Harness).
- **Reversal.** `.claude/rules/tests.md` (a81c0fe) says "`.unit.test.ts` no longer exist[s]". That dropped the suffix to make the unit suite the default; this design reinstates it because an explicit suffix on every suite is one rule instead of a rule plus an exception, and the harness closes the gap the default was covering.
- 35 tests sit beside their code, not in `tests/`: the whole platform layer (27), `app/` (2), `shared/value-objects/` (2), `layers/ui` (1), `layers/notifications/app` (1), `scripts/lib` (1), `test/harness` (1, stays: see below). `tests.md` exempted them on purpose; this design removes the exemption.
- No coverage configuration exists (`vitest.config.ts`, `package.json`, CI), so nothing to change there. CI calls the `pnpm test:*` scripts, and Playwright's `testDir`/`testMatch` are unaffected.
- Every e2e file boots its own server from `.output` (`setupApp()` in `test/e2e/setup-app.ts`), and some start worker/consumer processes (`test/e2e/role-process.ts`).

## Goals, non-goals, anti-goals

Goals: the census below applied; vitest globs by suffix only; a harness check that keeps it that way; rules, skill, quests and AGENTS.md describing the new layout.

Non-goals: #30 (domain types), #27 (quest order); moving source files (a test follows the code it covers, so `exports/csv.ts` keeps its test in `exports/tests/` even though one slice uses it); the todos player repo (it picks this up through its normal template sync); changing what any test asserts beyond the splits and the two generic extractions below.

Anti-goals: a test that stops running during the move (the before/after collected-test count must match, see Verification); weakening an assertion to make a split easier; per-feature copies of the generic checks.

## Approaches (for use-case e2e tests)

- **A. Split e2e by slice** — each slice's e2e file asserts that slice's behaviour, using other endpoints only as setup. Strictest reading of point (3); one place to look for a slice's tests. Cost: 5 feature e2e files become 18, so 13 more server boots per `pnpm test:e2e` run.
- **B. Keep feature e2e files as cross-slice flows**, move only unit/integration tests. Cheaper, but a slice's tests live in two places.

**Picked: A** (user). Lifecycle checks that are not a use case's business are extracted and tested once (user).

## Decisions

### Suffixes

| Suite | Suffix | Where |
|---|---|---|
| unit | `*.unit.test.ts` | `tests/` beside the code; `test/harness/` |
| integration | `*.integration.test.ts` | `tests/` beside the code; `test/integration/` for repo-wide checks |
| e2e | `*.e2e.test.ts` | `use-cases/<slice>/tests/` for one slice; `test/e2e/` for flows across features and generic API checks |
| fullstack | `*.spec.ts` | `test/fullstack/` only |

Qualifiers before the suffix stay (`view-contact-index.params.unit.test.ts`, `fail-contact-export.use-case.integration.test.ts`).

Feature-level `<feature>/tests/` holds unit and integration tests of shared code, plus shared e2e setup helpers. It holds **no** `*.e2e.test.ts` after this change.

The repo-level `test/` tree (`e2e/`, `integration/`, `harness/`, `fullstack/`, `support/`) keeps its layout: it already is a dedicated test folder.

### Generic checks (extracted, tested once)

Both go into `test/e2e/api.e2e.test.ts`, which already holds API-wide checks (`/api/me`, OpenAPI). This avoids an extra server boot.

1. **OpenAPI operations.** Replaces "lists the contact operations in the OpenAPI spec" (contacts) and "lists the three operations in the OpenAPI spec" (files). One test walks the app contract (`shared/app.contract.ts`) and asserts that every procedure's route (method + path) is in `/api/spec.json`. Procedures without an explicit route are listed in the test as known exceptions, not silently skipped (my call). The builder checks the contract for them first. The contacts-specific part, "phone is a string in the spec", is about the create-contact request schema, so it moves into `create-contact.e2e.test.ts`.
2. **Event log.** Replaces "logs created, updated and deleted events in order" (contacts). Logging inside the transaction is already covered by `layers/platform/server/lib/events/bus.test.ts`, and the create → update → delete order of events leaving the app by `test/e2e/outbound.e2e.test.ts`. What only an e2e can prove is that a write through the API logs its event with the subject type and the acting user. That becomes one test: one API write, then a check of its `domain_event_log` row (`subject_type`, `user_uuid` not null). The write is `POST /api/v1/contacts`, because contacts is the reference feature and `test/e2e/` already drives it in `inbound` and `outbound` (my call).

Per-slice permission checks (viewer gets 403 on create, 200 on read) are the slice's business and stay with the slice.

### Census

Paths are relative to the repo root. `S/` = `server/features/`, `N/` = `layers/notifications/`, `P/` = `layers/platform/`. "→ rename" means same folder, new suffix.

#### Unit (`*.test.ts` → `*.unit.test.ts`)

| Current | Target | Covers |
|---|---|---|
| `app/features/contacts/contactForm.test.ts` | `app/features/contacts/tests/contactForm.unit.test.ts` | contacts UI |
| `app/utils/oidc.test.ts` | `app/utils/tests/oidc.unit.test.ts` | app util |
| `N/app/utils/relative-time.test.ts` | `N/app/utils/tests/relative-time.unit.test.ts` | notifications UI util |
| `N/server/db/tests/columns.test.ts` | → rename | notifications db |
| `N/server/use-cases/view-my-notifications/tests/notification-key.test.ts` | → rename | view-my-notifications |
| `P/app/utils/json-api-error.test.ts` | `P/app/utils/tests/json-api-error.unit.test.ts` | platform |
| `P/app/utils/realtime-client.test.ts` | `P/app/utils/tests/realtime-client.unit.test.ts` | platform |
| `P/cli/run.test.ts` | `P/cli/tests/run.unit.test.ts` | platform CLI |
| `P/server/lib/api/{errors,permissions}.test.ts` | `P/server/lib/api/tests/*.unit.test.ts` | platform |
| `P/server/lib/auth/{bearer,origin,return-to}.test.ts` | `P/server/lib/auth/tests/*.unit.test.ts` | platform |
| `P/server/lib/cache/redis-cache.test.ts` | `P/server/lib/cache/tests/redis-cache.unit.test.ts` | platform |
| `P/server/lib/drizzle.test.ts`, `P/server/lib/role.test.ts` | `P/server/lib/tests/*.unit.test.ts` | platform |
| `P/server/lib/events/bus.test.ts` | `P/server/lib/events/tests/bus.unit.test.ts` | platform |
| `P/server/lib/files/{keys,mime-type}.test.ts` | `P/server/lib/files/tests/*.unit.test.ts` | platform |
| `P/server/lib/inbound/{inbox,signature}.test.ts` | `P/server/lib/inbound/tests/*.unit.test.ts` | platform |
| `P/server/lib/outbound/cloud-event.test.ts` | `P/server/lib/outbound/tests/cloud-event.unit.test.ts` | platform |
| `P/server/lib/realtime/{hub,publish,sse,topics}.test.ts` | `P/server/lib/realtime/tests/*.unit.test.ts` | platform |
| `P/shared/utils/permissions.test.ts` | `P/shared/utils/tests/permissions.unit.test.ts` | platform |
| `layers/ui/app/utils/api-error-message.test.ts` | `layers/ui/app/utils/tests/api-error-message.unit.test.ts` | ui layer |
| `scripts/lib/quests.test.ts` | `scripts/lib/tests/quests.unit.test.ts` | onboarding script |
| `server/db/tests/columns.test.ts` | → rename | db |
| `S/contacts/search/tests/contact.collector.test.ts` | → rename | contacts search (shared) |
| `S/contacts/tests/contact.mappers.test.ts` | → rename | contacts (shared) |
| `S/contacts/use-cases/view-contact-index/tests/view-contact-index.params.test.ts` | → rename | view-contact-index |
| `S/exports/tests/csv.test.ts` | → rename | exports root `csv.ts` |
| `S/search/tests/search-collections.test.ts` | → rename | search root |
| `S/search/use-cases/sync-search-collection/tests/sync-search-collection.guard.test.ts` | → rename | sync-search-collection |
| `S/users/tests/auth-caches.test.ts` | → rename | users root |
| `server/jobs/tests/jobs.test.ts` | → rename | job wiring |
| `shared/value-objects/{money,phone}.test.ts` | `shared/value-objects/tests/*.unit.test.ts` | shared kernel |
| `test/harness/harness.test.ts` | `test/harness/harness.unit.test.ts` | repo harness |

#### Integration

| Current | Target | Covers |
|---|---|---|
| `P/cli/seed.command.integration.test.ts` | `P/cli/tests/` | platform CLI |
| `P/server/lib/db.integration.test.ts` | `P/server/lib/tests/` | platform |
| `P/server/lib/{files/storage,inbound/inbox,inbound/jetstream,jobs/jobs,outbound/publisher,realtime/listener,search/search}.integration.test.ts` | each into its folder's `tests/` | platform |
| `test/integration/migrations.test.ts`, `schema.test.ts` | `test/integration/{migrations,schema}.integration.test.ts` | repo-wide |
| `N/server/use-cases/*/tests/*.integration.test.ts` (4), `S/*/use-cases/*/tests/*.integration.test.ts` (8) | unchanged | their slice |
| `S/contacts/tests/contact.repository.integration.test.ts`, `S/files/tests/file.repository.integration.test.ts` | unchanged | shared repositories |
| `S/contacts/search/tests/contact.sync.integration.test.ts` | unchanged | contacts search (shared) |
| `S/users/tests/user-resolver.integration.test.ts` | unchanged | users root |
| `server/tests/cli.integration.test.ts` | unchanged | CLI |

#### E2E: feature files split by slice

Each row is one `it` of the current file; it moves into `<slice>/tests/<slice>.e2e.test.ts`.

`S/contacts/tests/contacts.e2e.test.ts` (deleted):

| Test | Target slice |
|---|---|
| creates a contact and returns every field | `contacts/use-cases/create-contact` |
| rejects an invalid phone number | create-contact |
| rejects a discount in another currency | create-contact |
| refuses an unconfirmed file and inserts nothing | create-contact |
| lets a read-only user read but not create | split: 403 on create → create-contact; 200 on read → view-contact-detail |
| lists the contact operations in the OpenAPI spec, phone as a string | operations → generic OpenAPI check; phone as a string → create-contact |
| updates every field | update-contact |
| clears both file references on update | update-contact |
| deletes softly and answers contact_not_found afterwards | delete-contact |
| returns the file and a presigned avatar | view-contact-detail |
| logs created, updated and deleted events in order | generic event-log check |

`S/contacts/tests/contacts-search.e2e.test.ts` (deleted):

| Test | Target slice |
|---|---|
| finds new contacts after the sync job, with filter and sort | sync part → `contacts/use-cases/sync-contact-search`; filter and sort → `contacts/use-cases/view-contact-index` |
| shows an update, drops a deleted contact, advanced `typesense_sync.last_synced_at`, pings `search.contacts.synced` | sync-contact-search |
| reindexes once for two parallel CronJob runs and keeps the list complete | `search/use-cases/rebuild-search-collection` |

`S/exports/tests/exports.e2e.test.ts` (deleted):

| Test | Target slice |
|---|---|
| writes the CSV in the worker, pings the browser and serves a download | split: CSV content → `exports/use-cases/export-contacts`; SSE ping → `notify-export`; status and `downloadUrl` → `view-export` |
| hides an export from other users | view-export |
| forbids the export without `contact.export` | request-contact-export |
| finishes once when the worker is killed mid-job | export-contacts |

`S/files/tests/files.e2e.test.ts` (deleted):

| Test | Target slice |
|---|---|
| creates a file with a presigned upload URL | `files/use-cases/create-file` |
| refuses a PUT with another content type than announced | create-file (the presigned URL fixes the type) |
| rejects a type outside the allowed list | create-file |
| uploads, confirms and downloads | split: confirm → `confirm-file-upload`; download bytes and blurHash → `download-file` |
| answers file_not_found for an unknown file | split per path: confirm-file-upload, download-file |
| lists the three operations in the OpenAPI spec | generic OpenAPI check |

`N/server/tests/notifications.e2e.test.ts` (deleted):

| Test | Target slice |
|---|---|
| delivers a test notification to another user over SSE, lists it and marks it as read | split: SSE delivery → `send-test-notification`; listed, not in the sender's list → `view-my-notifications`; marked read, unread count drops → `mark-notification-as-read` |
| answers 404 in JSON:API format for an unknown notification | mark-notification-as-read |
| forbids users without notification permissions | view-my-notifications |
| server-renders the bell with the unread count | `view-unread-count` |

**Split flows (my call):** when one test splits across slices, each slice file reruns the flow as setup through a shared helper and asserts only its own part. Owning the flow in one slice and having the others read its outcome would tie the files together, which is what A rules out. The exports flow (enqueue, worker, wait) then runs in up to three files. That cost is included in the e2e wall-time measurement under Verification.

**Worker and consumer processes (my call):** each slice file that needs one starts it in `beforeAll` and stops it in `afterAll`, using `test/e2e/role-process.ts`, as `exports.e2e.test.ts` does today. With `fileParallelism: false`, no process outlives its file. The worker-killed test stays in `export-contacts.e2e.test.ts` and owns that file's worker.

Result: 18 slice e2e files (contacts 6, search 1, exports 4, files 3, notifications 4) instead of 5 feature e2e files. Where a split test needs another slice's endpoint as setup, the setup comes from a helper in `<feature>/tests/` (e.g. `createContact`, `uploadedFile`, the export-and-wait flow). This follows the `N/server/tests/notifications-test-setup.ts` precedent. Fixtures that already live in `test/support/` stay there.

#### E2E and fullstack unchanged

`test/e2e/{api,inbound,outbound,realtime,ssr}.e2e.test.ts` and all `test/fullstack/*.spec.ts` stay. `api.e2e.test.ts` gains the two generic checks.

### vitest.config.ts

```ts
unit:        include: ['**/*.unit.test.ts']
integration: include: ['**/*.integration.test.ts']
e2e:         include: ['**/*.e2e.test.ts']
```

Every project uses `exclude: ['**/node_modules/**', 'test/fixtures/**', '.output/**', '.nuxt/**']` up front, since the globs now scan from the root (my call). The unit project's suffix excludes go away. Timeouts, `fileParallelism`, `globalSetup` and the `TZ` env stay. There are no coverage settings to change.

`P/package.json` `files` gains `"!**/tests/**"` next to `"!**/*.test.ts"`, so test helpers moved into `tests/` stay out of the published layer.

### Harness (`test/harness/harness.unit.test.ts`)

New checks over `trackedFiles()`:

1. Every `*.test.ts` ends in `.unit.test.ts`, `.integration.test.ts` or `.e2e.test.ts`. This catches the "matches no project" gap.
2. Every `*.test.ts` outside `test/` has `/tests/` as its parent directory.
3. Every `*.e2e.test.ts` sits in `test/e2e/` or in a `use-cases/<slice>/tests/` folder.
4. Every `*.spec.ts` sits in `test/fullstack/`.

The existing "names only repo paths that exist" check already catches stale paths in docs. The existing "rule globs match a tracked file" check covers the `tests.md` `paths:` globs, which stay valid (`**/*.test.ts`).

### Docs

- `.claude/rules/tests.md`: new suffix table (above). Drop "`.int.test.ts` and `.unit.test.ts` no longer exist" and "Platform, `app/` and `shared/` tests keep their current places". The WRONG/RIGHT example becomes slice placement (`contacts/tests/contacts.e2e.test.ts` WRONG → `contacts/use-cases/create-contact/tests/create-contact.e2e.test.ts` RIGHT), plus one line on generic checks living in `test/e2e/api.e2e.test.ts`. Fix the example paths that move. Stay at 120 lines or fewer.
- `AGENTS.md` (`.claude/CLAUDE.md`): the layout table `test/` row, `pnpm test:unit  # *.unit.test.ts`.
- Other rules naming test paths: `db/migrations.md`, `platform/layer.md`, `server/jobs.md`, `server/search.md`, `server/use-case.md`.
- `.claude/skills/full-stack-feature/SKILL.md`: test step names per-slice files and suffixes.
- `docs/onboarding/README.md` and quests `01`, `03`, `04`, `05`, `07`, `08`, `side-search`, `side-webhook`: paths and suffixes only, no reordering (#27).
- `docs/personal-stack.md`: its one test path.
- Earlier specs under `docs/superpowers/specs/` are history and stay.

## Verification

- Before any change, save `vitest list` (test names per project) and the Playwright list. After the change, the union of test names must match, except for the documented splits and extractions. Compare `it` counts: the splits add a few, the generic checks replace three.
- `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration` and `pnpm test:e2e` pass; CI runs fullstack.
- Record the `pnpm test:e2e` wall time before and after; the 13 extra boots are the accepted cost of A.

## Left to the builder

- Commit order. Suggested: (1) suffix renames, globs and harness checks 1 and 4; (2) beside-code tests into `tests/`, imports fixed by script, harness check 2; (3) e2e splits, generic checks, harness check 3; (4) docs.
- Moves by script (`git mv` plus a relative-import rewrite `./x` → `../x`), not per-file edits.
- Names of the per-feature e2e setup helpers.
- Whether a split test's `describe` name changes to the slice name.
