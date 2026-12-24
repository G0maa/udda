---
name: full-stack-feature
description: Build a new feature, resource or CRUD module, or add one use case (endpoint, action, page, job) to an existing feature, the way the contacts module does it. Goes one use case at a time from contract to browser, covering table, permissions, procedure, events, jobs, search, UI and tests.
---

# Full-stack feature

Build one use case from contract to browser, finish it, then start the next. The `contacts` module is
the reference implementation: open the named file and follow it. The path-scoped rule for each part
loads when you open matching files; it holds the WRONG/RIGHT detail. Write each test before its code
(`.claude/rules/tests.md`).

Throughout, `<feature>` is plural (`contacts`), `<entity>` singular (`contact`), and `<action>` is
`<verb>-<entity>` (`create-contact`). Bare `<action>.*` files are in
`server/features/<feature>/use-cases/<action>/`; other bare server file names are at the feature root,
`server/features/<feature>/`.

## Where to start

- **A new feature:** section 1, then section 2 for one use case, usually create, because the others need rows.
- **One more use case in an existing feature:** section 2. First find the feature's closest slice, a better
  model than contacts, and check whether the feature has an `<entity>.events.ts`. Do only the part of
  section 1 that is missing, such as a column or a permission.

## 1. Base (once per feature)

1. **Brand:** `<entity>.schemas.ts` with only the branded `<Entity>Uuid` zod schema and type, used wherever
   the id appears. Reference: `server/features/contacts/contact.schemas.ts`.
2. **Table and migration:** `<entity>.table.ts` (`...timestamps`, `timestamptzColumn`, `isoDate` from
   `server/db/columns.ts`; `uuid().$type<<Entity>Uuid>()` on primary and foreign keys). Re-export it from
   `server/db/schema.ts`, `pnpm db:generate`, read the SQL, `pnpm cli:dev migrate`.
   Rule: `.claude/rules/db/migrations.md`.
3. **Permissions:** add those of the operations you know to `shared/app.permissions.ts`. Grant them to the
   roles that need them (`role.permissions`) in a migration made with `pnpm db:generate --custom`, then
   `pnpm cli:dev migrate`; `Udda admin` holds `all_permissions` and needs none. For tests, the admin and the
   viewer (only `contact.read`) usually suffice. If not, add a role and user to `server/db/seed/dev.sql`, list the
   user in `USERS` in `test/support/env.ts` and run `pnpm cli:dev seed`. Don't edit the `Contact viewer` role:
   the seed skips existing roles, and an integration test pins its permissions.

No contract, registry, repository or errors yet: each starts with the use case that needs it.

## 2. One use case, contract to browser (repeat)

1. **Contract:** `use-cases/<action>/<action>.contract.ts`, with the zod schemas only it uses and one `oc`
   route: `.route({ method, path: '/v1/…', tags, summary })`.
   Reference: `server/features/contacts/use-cases/create-contact/create-contact.contract.ts`.
   Rule: `.claude/rules/server/procedure.md`.
2. **Use case:** `<action>.use-case.ts`, one function, database first, writes in one transaction. Add
   `<action>.repository.ts` for its queries (over `DrizzleExecutor`, skipping soft-deleted rows) and
   `<action>.mapper.ts`, with a unit test, only when the response has another shape than its source (as
   `view-contact-detail.mapper.ts`). In a feature with events, a write emits one in its transaction (see "3. Effects").
   Test what needs a real database, such as a rollback, in `use-cases/<action>/tests/<action>.integration.test.ts`.
   Reference: `server/features/contacts/use-cases/`,
   `server/features/contacts/use-cases/update-contact/update-contact.repository.ts`.
   Rules: `.claude/rules/server/use-case.md`, `.claude/rules/server/repository.md`.
3. **e2e test:** `use-cases/<action>/tests/<action>.e2e.test.ts` against the built server: the behaviour,
   permission denial with the viewer, error codes. A flow across features goes in `test/e2e/`; behaviour
   that needs several processes (a job surviving a worker kill, realtime across replicas) in `test/fullstack/`.
   Reference: `server/features/contacts/use-cases/create-contact/tests/create-contact.e2e.test.ts`.
4. **Endpoint:** in this order, because `authed.<feature>.<name>` exists only once the key is registered:
   the key in `<entity>.contract.ts`; `<action>.procedure.ts`, which is
   `authed.<feature>.<name>.use(requirePermissions(PERMISSIONS.<ENTITY>_<ACTION>)).handler(…)` calling the
   use case; the procedure in the router, a plain map in `<feature>.registry.ts`.
   Reference: `server/features/contacts/contacts.registry.ts`.
5. **Client data:** `app/features/<feature>/<entity>.queries.ts` and `.mutations.ts` with keys under
   `['<feature>', …]`, and `<entity>.types.ts` naming the types from `ContractInputs` and `ContractOutputs`.
   Every mutation invalidates `['<feature>']`, even before there is a list.
   Reference: `app/features/contacts/contact.queries.ts`, `contact.types.ts`.
   Rule: `.claude/rules/app/data-fetching.md`.
6. **Page:** `app/pages/<feature>/index.vue` (+ `[<entity>Uuid].vue`), components in
   `app/features/<feature>/components/`, strings in both `i18n/locales/en.json` and `nl.json`.
   Reference: `app/pages/contacts/index.vue`. Rule: `.claude/rules/app/pages-components.md`.
7. **Check** it (see "Done when").

Skip 5 and 6 for an operation no page uses.

The shared lists grow one operation at a time:

| File | First use case | Each later one |
|---|---|---|
| `<entity>.contract.ts` | Create with this one key; add to `shared/app.contract.ts` | Add a key |
| `<feature>.registry.ts` | Create with this one procedure; merge into `server/features/app.router.ts` | Add a line |
| `<entity>.queries.ts`, `.mutations.ts`, `.types.ts` | Create the ones it needs | Add a function or type |
| Page | Create, with its entry in `layers/ui/app/components/AppNavigation.vue` (label in `layers/ui/i18n/locales/`) | Extend it, or add a page |

**The contract map and the router hold the same keys, only for operations that are built.** Typecheck fails
between adding a key and its procedure, so add both in the same turn: the Stop hook runs typecheck.

## What lives at the feature root

Slices never import each other, and a feature imports another feature's root files only.

| Starts at the root | Starts in the slice, moves when a second slice (also another feature's) needs it |
|---|---|
| Brand and table (section 1) | Input schemas → `<entity>.schemas.ts` |
| Contract map and registry (first use case) | Queries, `alive()`, column conversions such as `toDiscountAmount()` → `<entity>.repository.ts` |
| `<entity>.errors.ts`, subclasses of the platform's `NotFoundApiError` … (first use case that can miss) | A job contract → `<action>.job.ts` at the root |
| `<entity>.events.ts` (first event), `<feature>.jobs.ts` (first job) | e2e setup helpers → the root's `tests/` |

- Contacts shows the end state: `insertContact` is in `server/features/contacts/contact.repository.ts` because
  the inbox also calls it. A new feature's insert starts in its create slice, as in
  `server/features/files/use-cases/create-file/create-file.repository.ts`.
  Errors: `server/features/contacts/contact.errors.ts`.
- **To move:** move the function, not the whole file, and delete a slice file left empty. Update the imports and
  `git grep` the old path in `.claude/` and `docs/onboarding/`: the harness test fails on a path that is gone.
  A test of the function itself moves to the root's `tests/`; a test of the use case stays.
- Two use cases that do the same steps each keep their own copy until that causes a bug.
- Two named exceptions: `contacts.registry.ts` and `contact.contract.ts` import from the export slice.

## 3. Effects (only when something must react to a change)

- **Events:** `<entity>.events.ts` (`defineDomainEvent`, content holding branded ids, each event naming its
  subject). Emit one from every write the reaction depends on, in that use case's transaction.
  Rule: `.claude/rules/server/events.md`.
- **In a feature that already has events,** reuse one that describes the change. For a new event, go through
  the feature's subscribers: each lists its events by name, so search and NATS ignore one that isn't added.
- **A subscriber or job is a slice,** built one at a time like a use case, with its own tests but no contract or page:
  - `<action>.subscriber.ts`, called from `register<Entity>Subscribers()` in `<feature>.registry.ts`. The first
    one adds that function to `server/events/app.subscribers.ts`.
    Reference: `server/features/contacts/contacts.registry.ts`.
  - `<action>.job.ts` and `<action>.job-handler.ts` (for a schedule, a `.cron.ts` beside them and a `cron-*`
    compose service). Contracts are listed in `<feature>.jobs.ts`, handlers in `<feature>.registry.ts`; the
    first one adds those lists to `server/jobs/app.jobs.ts` and `server/jobs/app.job-handlers.ts`.
    `pnpm cli:dev migrate` creates the queue.
    Reference: `server/features/exports/`. Rule: `.claude/rules/server/jobs.md`.
- **An endpoint that hands work to a job** (as the CSV export): build the job slice first, since its use case
  can be tested directly, then the endpoint that enqueues it.
- **Search comes last:** it needs events from create, update and delete.
  1. Put the collection and collector in `search/` at the feature root, register them in
     `server/features/search/search-collections.ts`, add the collection to `searchCollectionsStep([…])` in
     `server/cli.ts`, and run `pnpm cli:dev migrate`, which creates only the collections listed there.
  2. Add the sync subscriber, and a nightly rebuild: a `.cron.ts` export and `cron-*` compose service like those of
     `server/features/search/use-cases/rebuild-search-collection/`.
  3. The new collection is empty until its first sync. Fill it with a worker running:
     `pnpm cli:dev enqueue search.rebuild '{"collection":"<feature>"}'`. Only then switch the list to Typesense.

  Reference: `server/features/contacts/search/`. Rule: `.claude/rules/server/search.md`.

## Done when

**Each use case,** before the next one starts:

```bash
pnpm lint && pnpm typecheck && pnpm test:unit
pnpm vitest run --project integration server/features/<feature>/use-cases/<action>
pnpm vitest run --project e2e server/features/<feature>/use-cases/<action>
```

all pass (skip a suite the slice has no tests for; stop the compose app services before e2e). Run the same for any
other slice you changed, and for the root's `tests/` after a move. It works in `pnpm dev` signed in as
`admin@udda.local`; a job also needs a worker running (`.claude/CLAUDE.md`, "Local environment").

**The feature:** the PR's CI run, which runs every suite, is green.
