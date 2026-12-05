# Vertical slices for server features

Issue: G0maa/udda#9, under the playthrough findings G0maa/udda#8. Found while playing G0maa/udda#3.

## Intent

A use case folder holds everything about one action: how it is triggered (procedure, job, cron,
subscriber), the queries only it runs, and its tests. Reading or deleting a feature's action means
opening or deleting one folder. `layers/notifications` already works this way; the app's features
follow it.

## Goals

- Every entry point lives in the slice it triggers: `.procedure.ts`, `.job.ts` + `.job-handler.ts`,
  `.cron.ts`, `.subscriber.ts`.
- Repository functions used by one slice live in that slice.
- Tests live in a `tests/` directory beside the code they test; the suffix picks the suite.
- Central registries list features, not use cases.
- Rules, the `full-stack-feature` skill, the quests and the harness describe the new layout.

## Non-goals

- The client (`app/features/`). It follows after the frontend quests of #3.
- Moving `files` into a layer (option B below).
- Speeding up e2e further. #1 made it build once per run (`test/e2e/setup-app.ts`); this refactor must
  not make it slower.
- Auto-discovery of slices. Nitro has no `import.meta.glob` on the server, and the job list must stay a
  pure module that esbuild bundles into `cli.mjs`; explicit lists are kept.

## Decisions

### Slice rules

1. A slice is `server/features/<feature>/use-cases/<verb>-<entity>/`. The folder names the action, the
   file suffix names the trigger. No trigger suffix on the folder: one action can have several
   triggers (`create-user-notifications` has a subscriber and a job).
2. Slices never import each other. Code used by two or more slices moves to the feature root
   (`<entity>.repository.ts`, `.mappers.ts`, `.errors.ts`, `.events.ts`, `search/`).
3. A feature imports another feature's root files only, never its slices. `contacts` uses
   `files/file.repository.ts` (`findFiles`, `confirmedFileExists`), `file-presigner.ts`,
   `file.errors.ts`.
4. Nitro-owned entry points stay where Nitro needs them (`server/api/**`, `server/plugins/**`) and
   are one call into a slice, as `server/api/webhooks/partner.post.ts` is today.
5. Infrastructure that is not an action stays at the feature root with its own `tests/`
   (`users/auth-caches.ts`, `users/user-resolver.ts`, `exports/csv.ts`).

### Per-feature lists

A feature has only the lists it needs, each a plain array or object of its slices:

| File | Holds | Read by |
|---|---|---|
| `<entity>.router.ts` | procedures | `server/features/router.ts` |
| `<feature>.jobs.ts` | job contracts (relative imports and package names only) | `server/jobs/index.ts` → `cli.mjs` |
| `<feature>.job-handlers.ts` | job handlers | `server/jobs/handlers.ts` |
| `<feature>.subscribers.ts` | `register<Feature>Subscribers()` | `server/events/subscribers.ts` |

The central files then import one list per feature, as they already do for notifications.

### Crons

`<use-case>.cron.ts` exports `{ job, data, schedule }` beside the job it enqueues. Running stays as
the jobs rule says: a container runs `cli.mjs enqueue <job> <data>`. Compose has no scheduler, so
`schedule` documents the intended cadence until there is a deploy target. A harness test checks that
every `.cron.ts` has a `cron-*` compose service with the same job name and data, so the two cannot
drift.

### Tests

| Suffix | Suite | Location |
|---|---|---|
| `.test.ts` | unit | `tests/` beside the code |
| `.integration.test.ts` | integration | `tests/` beside the code; `test/integration/` for database-wide tests |
| `.e2e.test.ts` | e2e (built server + worker + consumer) | `<feature>/tests/` for one feature; `test/e2e/` for flows across features |
| `.spec.ts` | full-stack (Playwright) | `test/fullstack/` only |

- `.int.test.ts` and `.unit.test.ts` are renamed and dropped from the globs.
- `vitest.config.ts`: the e2e project includes `**/*.e2e.test.ts`; the unit project excludes it
  (its `server/**/*.test.ts` glob would otherwise run e2e files).
- e2e files move whole, one per feature. The build runs once per run (`test/e2e/build-once.ts` as the
  e2e project's global setup), so where a file lives costs nothing; splitting per slice is left to the
  plan. `setupApp()` fixes `rootDir`, so moved files only change their import of it.
- CI runs the `pnpm test:*` scripts, so the workflows need no change; the suite table in
  `.claude/rules/tests.md` names the new locations.
- `test/support/`, `test/harness/`, `test/integration/` and `test/fullstack/` stay.

### `files` stays an app feature (option A)

Its root keeps what other features use: `file.repository.ts` with `findFiles` and
`confirmedFileExists`, `file-presigner.ts`, `file.errors.ts`, the `FileRow` type. Single-use queries
move into slices. Moving the whole feature into a layer (table, migration, contract) is a separate
change.

### Code that is not where it belongs

- `search.sync` and `search.rebuild` serve any collection (the handler looks the collection up by
  name); only the contacts registration is contact-specific. They move to a new `search` feature with
  a collection registry; `contacts` keeps its collection, collector and the subscriber that enqueues
  a sync.
- `outboundPublishJobHandler` has no contact code and its contract is already in
  `layers/platform/server/lib/outbound/`. The handler moves next to it.

## Target layout

### `contacts`

```
server/features/contacts/
├── contact.router.ts
├── contact.subscribers.ts
├── contact.events.ts
├── contact.errors.ts
├── contact.mappers.ts
├── contact.repository.ts           # shared only: ContactRow, ContactValues, alive()
├── search/
│   ├── contact.collection.ts
│   ├── contact.collector.ts
│   └── tests/
│       └── contact.collector.test.ts
├── tests/
│   ├── contact.mappers.test.ts
│   ├── contacts.e2e.test.ts
│   └── contacts-search.e2e.test.ts
└── use-cases/
    ├── create-contact/
    │   ├── create-contact.procedure.ts
    │   ├── create-contact.use-case.ts
    │   ├── create-contact.repository.ts
    │   └── tests/
    │       └── create-contact.integration.test.ts
    ├── view-contact-index/             # reads Typesense: no repository
    │   ├── view-contact-index.procedure.ts
    │   ├── view-contact-index.use-case.ts
    │   ├── view-contact-index.params.ts
    │   └── tests/
    │       └── view-contact-index.params.test.ts
    ├── view-contact-detail/            # same shape as create-contact
    ├── update-contact/
    ├── delete-contact/
    ├── sync-contact-search/
    │   └── sync-contact-search.subscriber.ts
    └── publish-contact-events/
        └── publish-contact-events.subscriber.ts
```

Each query in `contact.repository.ts` has one caller and moves to its slice. The root file keeps what
the slices' queries share: `ContactRow`, `ContactValues` and the `alive()` soft-delete filter. `utcNow`
is not contact-specific and moves to `server/db/` for every repository (the comments and repository
rules quote it, so their paths follow). `contact.repository.integration.test.ts` is split into the slices' `tests/`. `contacts.export` is
mounted in `contact.router.ts` but its procedure lives in
`exports/use-cases/request-contact-export/`.

### `search`

```
server/features/search/
├── search.jobs.ts
├── search.job-handlers.ts
├── search-collections.ts           # registry: name → collection + collector
└── use-cases/
    ├── sync-search-collection/
    │   ├── sync-search-collection.job.ts
    │   ├── sync-search-collection.job-handler.ts
    │   ├── sync-search-collection.guard.ts
    │   └── tests/
    │       ├── sync-search-collection.guard.test.ts
    │       └── sync-search-collection.integration.test.ts
    └── rebuild-search-collection/
        ├── rebuild-search-collection.job.ts
        ├── rebuild-search-collection.job-handler.ts
        └── rebuild-search-collection.cron.ts
```

Job names (`search.sync`, `search.rebuild`) and the `search.rebuild` queue's `exclusive` policy do not
change: queued jobs and the `cron-search-rebuild` compose service keep working.

### Other features

| Feature | Change |
|---|---|
| `files` | `create-file`, `confirm-file-upload`, `download-file` get a `.procedure.ts` and their single-use queries; root keeps the shared surface above; `tests/files.e2e.test.ts` |
| `exports` | `view-export.procedure.ts`, `request-contact-export.procedure.ts`; `exports.jobs.ts`, `.job-handlers.ts`, `.subscribers.ts`; `tests/csv.test.ts`, `tests/exports.e2e.test.ts` |
| `inbound` | `inbound.jobs.ts`, `.job-handlers.ts`; tests renamed to `.integration.test.ts` |
| `me` | `use-cases/view-me/` with procedure and use case, out of the inline handler in `server/features/router.ts` |
| `users` | tests into `users/tests/` |
| `layers/notifications` | renames only (`.int` → `.integration`, `.unit` → plain); `notifications.int.test.ts` split per slice; `test/e2e/notifications.test.ts` moves to the layer |

`test/e2e/` keeps the cross-feature flows: `api`, `inbound`, `outbound`, `realtime`, `ssr`.

## Order of work

Each step is one commit and leaves unit, integration, e2e, lint and typecheck green. Each commit also
updates the rules, skill, quests and `.claude/CLAUDE.md` lines that name the paths it moves, since the
harness test fails on a missing path.

1. Test suffixes and `vitest.config.ts` (renames, e2e glob, unit exclusion).
2. Outbound-publish handler into the platform layer.
3. `search` feature out of `contacts/search/`, including the inline subscriber.
4. `contacts` slices: procedures, repositories, subscribers, tests.
5. `files`, then `exports`, `inbound`, `me`, `users`.
6. Per-feature lists; central registries import them.
7. `.cron.ts` and its harness check.
8. Single-feature e2e files into their features.
9. Rule text for the new conventions: `use-case.md`, `procedure.md` (globs must match
   `server/features/**/*.procedure.ts`), `repository.md`, `jobs.md`, `events.md`, `search.md`,
   `tests.md`; the `full-stack-feature` skill steps; quests that teach the layout; the layout table in
   `.claude/CLAUDE.md`.

## Done when

- No feature root holds a router with inline handlers or a query used by one slice.
- `server/jobs/index.ts`, `server/jobs/handlers.ts` and `server/events/subscribers.ts` import one
  list per feature.
- No test file sits outside a `tests/` directory or the central `test/` folders.
- All suites pass, and `node scripts/prove-outside-layer.mjs both` still passes after step 2.
- The changes cherry-pick cleanly onto the todos player repo (same base tree as `b210467`).

## Left to the plan

- Exact file moves per step, and whether `git mv` keeps blame for each.
- Which `contact.repository.integration.test.ts` cases go to which slice.
- The rule examples (WRONG/RIGHT) that change wording, not only paths.
