# full-stack-feature skill: one use case end to end before the rest

Issue #37 (from #27). Status: approved on 2026-12-24. Follows `2026-12-22-quests-by-use-case-design.md` (#36), which gave the onboarding quests this order.

## Intent

Udda's layout rests on developing every use case separately. The skill teaches the opposite: every contract, then every use case, then every procedure, then the UI. An agent following it can call nothing until step 6 and see nothing until step 10. After this change it lays a small base, takes one use case from contract to browser, and repeats that step for each of the others. Adding a use case to an existing feature is the same step, started directly.

## Goals

- Each use case works and is tested before the next one starts.
- `pnpm typecheck` can pass after each use case.
- The skill says where to start, for a new feature and for an existing one, and states each instruction once.
- Every reference and rule pointer in the current steps survives.

## Non-goals

- Changing the rules, the quests, the harness test or any code.
- A second skill, or a walkthrough with code. The rules hold the WRONG/RIGHT detail.

## Anti-goals

- A separate "existing feature" section that repeats the use-case step and drifts from it.

## The issue against `main` at 159b3bf

| Claim | Status |
|---|---|
| Steps go by layer; no endpoint until step 6, no page until step 10, e2e in step 11 | Holds, same step numbers |
| "errors and mappers" are a step before the use cases | Outdated since #41: step 4 is errors only, and a mapper lives in its slice (step 5) |
| Typecheck fails from registering the contract until the router is done | Holds. Tried: a registered contract key without a procedure fails in `server/features/app.router.ts`; with it, typecheck passes. Also true for a feature with one operation |
| Base is "uuid, table and migration, permissions" | Holds, but the uuid is now the brand in `<entity>.schemas.ts` (#40), not a file of its own |
| "The feature's contract and router" | The router is now an export of `<feature>.registry.ts`, beside the subscribers and job handlers (#40) |
| The skill still teaches the old order; #36 reorders the quests | Holds; #36 is merged |
| Adding to an existing feature "is step 3 by itself" | Nearly. It can also need a column or permission from the base, and a write must emit an event if the feature has events |

The issue missed:

- The skill never says that a new search collection must also be added to `searchCollectionsStep([…])` in `server/cli.ts`. Without it, `migrate` doesn't create the collection.
- Its "Done when" runs every suite locally, while `tests.md` says to run what the change reaches and let CI on the PR be the full gate.

## Approaches

- **One skill, with a repeatable use-case step and two ways in (picked).** A new feature starts at step 1, an existing one at step 2. Nothing is said twice.
- Two skills, `add-use-case` and `full-stack-feature`, the second calling the first. A sharper trigger, but the base, the root-file rules and the events part would be split over two files or repeated.
- Keep the layer order and add "do this per use case". The smallest edit, but the steps would still read, and be followed, as layers.

## Design

### Shape of the skill

| Part | Holds | Old steps |
|---|---|---|
| Intro | Contacts as reference, test-first, naming | intro |
| Where to start | New feature: step 1. One more use case: step 2 | new |
| 1. Base | Brand, table and migration, permissions | 1 (brand), 2, 6 (permissions) |
| 2. One use case, contract to browser | Repeated per use case | 1, 3, 4, 5, 6, 9, 10, 11 |
| 3. Effects, only if needed | Events and subscribers, jobs, search | 7, 8 |
| What lives at the feature root | One table, used by steps 2 and 3 | 3, 4, 5 |
| Done when | Per use case, and for the feature | done when |

### Where to start

- **A new feature:** step 1, then step 2 for one use case, usually create, because the others need rows. Finish it before starting the next.
- **One use case in an existing feature:** step 2. First look at two things: the feature's closest slice, which is a better model than contacts, and whether it has an `<entity>.events.ts`. Go back to step 1 only for a column or permission that is missing.

### Step 1: the base

- `<entity>.schemas.ts` with only the brand.
- The table, its re-export, the migration: the current step 2 unchanged.
- Permissions for the operations already known, in `shared/app.permissions.ts`; the grant migration for roles that need them (`Udda admin` holds `all_permissions` and needs none); what the e2e test users need.

No contract, registry, repository or errors yet: each starts with the use case that needs it.

### Step 2: one use case

In this order, writing each test before its code:

1. **Contract** in the slice, with the schemas only it uses.
2. **Server:** use case, plus a slice repository and mapper if needed. A write in a feature with events emits one in its transaction.
3. **Endpoint:** add the contract's key to the feature's map, write the procedure with its permission, add it to the router. In that order, because `authed.<feature>.<name>` exists only once the key is registered.
4. **e2e test:** the behaviour, permission denial, error codes. Written before the endpoint, like every test here.
5. **Client data**, then **page, components, strings**. Skip both for an operation no page uses.
6. **Check** (see "Done when"), then the next use case.

The lists grow one operation at a time. This table is all that differs between the first use case and a later one:

| File | First use case | Each later one |
|---|---|---|
| `<entity>.contract.ts` | Create with this one key; add to `shared/app.contract.ts` | Add a key |
| `<feature>.registry.ts` | Create with this one procedure; merge into `server/features/app.router.ts` | Add a line |
| `<entity>.queries.ts`, `.mutations.ts`, `.types.ts` | Create the ones it needs | Add a function or type |
| Page | Create it, with its navigation entry (`layers/ui/app/components/AppNavigation.vue`) | Extend it, or add a page |

**The rule that keeps typecheck green:** the contract map and the router hold the same keys, and only operations that are built. Typecheck fails between adding a contract key and its procedure, so add both in the same turn: the Stop hook runs typecheck when a turn ends.

Mutations invalidate the feature's root key from the first one on, even before there is a list.

### What lives at the feature root

| Starts at the root | Starts in the slice, moves when a second slice needs it |
|---|---|
| Brand and table (step 1) | Input schemas → `<entity>.schemas.ts` |
| Contract map and registry (first use case) | Queries, predicates (`alive()`), column conversions → `<entity>.repository.ts` |
| `<entity>.errors.ts` (first use case that can miss) | A job contract → `<action>.job.ts` at the root |
| `<entity>.events.ts` (first event), `<feature>.jobs.ts` (first job) | e2e setup helpers → `<feature>/tests/` |

- **Errors start at the root.** `ExportNotFoundError` and `UserNotificationNotFoundError` each have one user and are there, and the file table in `use-case.md` has no error file for a slice. Quest 06 reads as if the error moves together with `alive()`. The code wins, and the quest stays as it is.
- **Contacts shows the end state, not the start.** `insertContact` is at the root because the inbox also calls it. A new feature's insert starts in its create slice, as in `server/features/files/use-cases/create-file/create-file.repository.ts`.
- **"Second slice" includes another feature's slice**, which may import root files only.
- **To move:** move the function, not the whole file, and delete a slice file left empty. Update its imports, and `git grep` the old path in `.claude/` and `docs/onboarding/`, because the harness test fails on a named path that is gone. A test of the function itself moves to `<feature>/tests/`; a test of the use case stays.
- **Steps are not code to share.** Two use cases that do the same steps keep their own copies until that causes a bug, as the skill says today.

### Step 3: effects

A new feature gets events when something has to react to a change, not before. Then:

- **Events:** define them at the root and emit one from every write the reaction depends on. Those use cases are finished, so each gains one line.
- **A subscriber or job is a slice**, built one at a time like a use case, with its own tests but without a contract or page. It is registered in `<feature>.registry.ts`; the first one also adds the feature to the central list (`server/events/app.subscribers.ts`, `server/jobs/app.jobs.ts`, `server/jobs/app.job-handlers.ts`).
- **An endpoint that hands work to a job** (as the CSV export does): build the job slice first, since its use case can be tested directly, then the endpoint that enqueues it.
- **Search comes last.** It needs events from create, update and delete. Add the collection and collector, register them in `server/features/search/search-collections.ts` and `server/cli.ts`, add the sync subscriber, and only then switch the list to Typesense.

**In a feature that already has events,** emitting belongs to step 2. Reuse an existing event if it describes the change. For a new event, go through the feature's subscribers: each lists its events by name, so search and NATS ignore one that isn't added.

### Done when

- **Each use case:** `pnpm lint`, `pnpm typecheck` and `pnpm test:unit` pass, as do the slice's own integration and e2e test files; it works in `pnpm dev` signed in as `admin@udda.local`. Only then start the next.
- **The feature:** the PR's CI run is green, which runs all suites. Stopping the compose app services before a local e2e run stays in the text.

This replaces the block that runs every suite locally, to match `tests.md`.

### Pointers kept

| From step | References | Rule | Now in |
|---|---|---|---|
| 1 | `contact.schemas.ts`, `contact.contract.ts`, `create-contact.contract.ts`, `shared/app.contract.ts` | `procedure.md` | 1 (brand), 2 |
| 2 | `server/db/columns.ts`, `server/db/schema.ts` | `migrations.md` | 1 |
| 3 | `contact.repository.ts`, `update-contact.repository.ts` | `repository.md` | 2, root table |
| 4 | `contact.errors.ts` | | 2, root table |
| 5 | `contacts/use-cases/`, `view-contact-detail.mapper.ts`, the two named import exceptions | `use-case.md` | 2, root table |
| 6 | `contacts.registry.ts`, `app.router.ts`, `app.permissions.ts` | `procedure.md` | 1 (permissions), 2 |
| 7 | `contacts.registry.ts`, `app.subscribers.ts` | `events.md` | 3 |
| 8 | `exports/`, `contacts/search/`, `search-collections.ts`, `app.jobs.ts`, `app.job-handlers.ts` | `jobs.md`, `search.md` | 3 |
| 9 | `contact.queries.ts`, `contact.types.ts` | `data-fetching.md` | 2 |
| 10 | `app/pages/contacts/index.vue`, both locale files | `pages-components.md` | 2 |
| 11 | `create-contact.e2e.test.ts`, `test/e2e/`, `test/fullstack/` | `tests.md` | 2, 3 |

Added: `create-file.repository.ts`, `AppNavigation.vue`, `server/cli.ts`.

### Other files

- The skill's `description` names both uses: a new feature, or one use case added to an existing one.
- `.claude/CLAUDE.md` and `docs/personal-stack.md` describe the skill as "a new feature end to end". Both add the second use.

## Walked on paper

### A small new feature: `notes` (create, list, edit; tell the owner when a note changes)

| Step | Files | Can be shown |
|---|---|---|
| Base | `note.schemas.ts` (brand), `note.table.ts`, migration, `NOTE_READ`, `NOTE_CREATE`, `NOTE_UPDATE` | Migration applies; typecheck passes, nothing registered |
| `create-note` | Slice with its input schema and `insertNote`; contract map and registry with `create`; mutation, page, navigation, form | 201, 400, 403; a toast in the browser |
| `view-note-index` | Slice; one key and one line; query and table | A new note appears without a reload |
| `update-note` | Slice with its own `updateNoteRow` and `alive()`; `note.errors.ts`; the input schema moves to `note.schemas.ts`, its second user | 204, 404, 403; the form also edits |
| Effect | `note.events.ts` with `noteUpdated`; one line in `update-note`; subscriber slice; first entry in the central subscriber list | Notification appears; a rollback leaves none |

Findings: `alive()` stays in `update-note`, because the list filters on `deletedAt` without an id. Only `noteUpdated` is defined, since nothing reacts to the other write. Typecheck can pass at the end of every row.

### One use case in contacts: `deactivate-contact`

Starts at step 2. The column `isActive` and the permission `CONTACT_UPDATE` exist, so nothing from the base is needed. The closest slice is `delete-contact`.

1. Contract, `POST /v1/contacts/{uuid}/deactivate`, in the slice.
2. The use case needs `updateContactRow`, which `update-contact` owns. As the second user it moves to `contact.repository.ts`. `update-contact.repository.ts` is then empty and goes.
3. It throws the existing `ContactNotFoundError` and emits the existing `contactUpdated`, so search and NATS follow without a change.
4. One key in `contact.contract.ts`, one line in `contacts.registry.ts`.
5. Tests in the slice; a mutation; a button on the detail page behind `useCan`; both locale files.

Findings: a new `contactDeactivated` event would have left the search index stale until both subscribers listed it. That is why step 3 has the paragraph on features that already have events.

The server part of this walk was also tried in a throwaway worktree. Typecheck fails with only the contract key and passes with the procedure. One of 164 unit tests failed: the harness, because this skill names the deleted `update-contact.repository.ts`. That is where the `git grep` advice comes from. Integration, e2e and the UI were not tried.

## Verification of the change

- `pnpm lint` and `pnpm test:unit` pass, including the harness test on named paths.
- Every backticked repo path and rule in the old `SKILL.md` is in the new one, compared by script.
- Both walks are repeated against the final text, looking for a step that needs something a later step introduces.

## Left to the builder

- The wording, as long as the skill stays short: the current file is 6.4 KB, and the tables should replace prose, not add to it.
