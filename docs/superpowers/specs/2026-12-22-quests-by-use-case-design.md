# Quests: one use case end to end before the rest

Issue: G0maa/udda#27. Follows `2026-11-29-onboarding-kit-design.md`, whose core quest list this replaces.

## Intent

Udda's layout rests on developing every use case separately. The core quests teach the opposite: the
contract for every operation, then every repository function, then every use case. Nothing answers a
request until quest 05, and nothing shows in a browser until quest 07.

After this change the player lays a small base, takes one use case (create) from contract to browser,
and then adds the others one at a time.

## Goals

- From quest 02 on, every quest ends in behaviour the player can run and has tested.
- Each remaining use case is one quest: contract, repository, use case, procedure, UI and tests.
- Each quest introduces one or two new ideas. Later quests don't re-explain the slice's layers.

## Non-goals

- Changing side quests, `scripts/onboarding-start.mjs` or the quest file format.
- Compatibility with repos that already opened the old quests as issues.
- Reordering the `full-stack-feature` skill, which also builds in layers. That needs its own issue.

## Anti-goals

- Later quests that read "do quest 02 again for update". Each has its own reason to exist.
- A walkthrough. As before: goal, pointers and hints, no code beyond an identifier or a one-liner.

## Constraints

- Frontmatter, the five sections, and the parser in `scripts/lib/quests.mjs` stay as they are.
- `test/harness/harness.unit.test.ts` checks every backticked repo path in the quests. Files the
  player creates are written with a placeholder (`server/features/<feature>/…`).
- Tests follow `.claude/rules/tests.md`: a slice's tests live in the slice, and a feature-level
  `<feature>.e2e.test.ts` is rejected.

## Approaches

How to split the first use case:

- **Base, create on the server, create in the browser (chosen).** Three quests, each ending in
  something checkable. The first use case spans two issues.
- **Base, then all of create in one quest.** One issue per use case throughout, but the first would
  introduce nearly every layer at once.

How to split the rest:

- **One quest per use case (chosen).** Matches the layout and the issue; ten core quests, up from nine.
- **Grouped (list with detail, update with delete).** Eight quests and less repetition, but two use
  cases per issue.

## Core quests

Each depends on the one before it. The existing prose is reused where it still fits.

| # | File | Title | New ideas |
|---|---|---|---|
| 00 | `00-environment.md` | Get the stack running | unchanged |
| 01 | `01-base.md` | The feature's base: table, ids and permissions | schema, migration, branded ids, roles |
| 02 | `02-create-api.md` | Create a todo: from contract to API | the layers of a slice |
| 03 | `03-create-page.md` | Create a todo: in the browser | typed client, mutation, i18n, `useCan` |
| 04 | `04-list.md` | List todos | queries, pagination, hiding soft-deleted rows |
| 05 | `05-detail.md` | View one todo | not-found error, the `alive()` predicate |
| 06 | `06-update.md` | Update a todo | sharing between slices, writes that may match no row |
| 07 | `07-delete.md` | Delete a todo | soft delete as a write |
| 08 | `08-events.md` | In-process domain events and a subscriber | effects inside the transaction |
| 09 | `09-full-stack.md` | The finished feature in a browser | choosing a test level |

### 01 Base

- `todo.uuid.ts`, `todo.table.ts` re-exported from `server/db/schema.ts`, and the migration.
- Hint from #30: brand foreign keys too; the owner is a `UserUuid` from
  `@udda/platform/shared/user.uuid`.
- All four `TODO_*` permissions (read, create, update, delete). No grant migration: `Udda admin`, the
  only role migrations create, holds `all_permissions`. A hint says that a role living in a real
  database gets new permissions through a migration.
- A limited role holding `todo.read` only, and its user, in `server/db/seed/dev.sql` and `USERS` in
  `test/support/env.ts`.
- Done when: migrate and seed succeed, and the player's schema test passes in the integration suite.

### 02 Create on the server

- `ContactCreateSchema`-style input, one `.contract.ts`, the feature's contract and router holding only
  `create`, both registered straight away in `shared/app.contract.ts` and `server/features/app.router.ts`.
  The old "do not register the contract yet" hint goes: a one-procedure contract typechecks with a
  one-procedure router.
- `insert<Entity>`, the request-to-row mapper with a unit test, the use case in one transaction, the
  procedure with `requirePermissions`.
- The owner comes from the signed-in user, never from the input.
- Done when: the slice's e2e test gets a 201, a 400 for invalid input, and a 403 as the limited user;
  the generic OpenAPI check in `test/e2e/api.e2e.test.ts` passes with the todo contract registered
  (replaces the per-feature spec test, from #29); the player signed in through Zitadel and called it.
- Hint: there is no read endpoint yet, so the test checks the stored row through the database.

### 03 Create in the browser

- The page with `session-auth`, its navigation entry, a form component, the create mutation, and
  strings in `en.json` and `nl.json`.
- There is no list yet, so the form reports success with a toast. The next quest makes it visible.
- Done when: the player created a todo in `pnpm dev`, and a server-rendered check in the style of
  `test/e2e/ssr.e2e.test.ts` shows the limited user gets no create button.

### 04 List

- Reads Postgres. Hint: `view-contact-index` reads Typesense, so follow its contract and pagination but
  not its data source; the search side quest makes that switch later.
- The first read, so the first to skip soft-deleted rows. An integration test inserts a soft-deleted
  row and shows it is not listed.
- The player decides whose todos the list shows, and tests that decision.
- UI: the table on the page. The create mutation now invalidates the feature's root key, so a new todo
  appears without a reload.

### 05 View one todo

- The first use case that can miss: the repository returns `null`, and the use case throws the
  feature's not-found error, which maps to a 404.
- Finding one row by id brings in `alive(uuid)`. Only this slice uses it, so it starts here.
- Someone else's todo follows the decision made in 04, with a test.
- UI: a detail page, reached from the list.

### 06 Update

- The second slice to need `alive()` and the not-found error: slices never import each other, so shared
  code moves to the feature root.
- The write reports whether a row changed. An integration test shows a soft-deleted todo cannot be
  updated. Hint kept from old quest 03: why does `updated_at` change when the update doesn't set it?
- 204 with no output, as in contacts. UI: the create form, now also editing; list and detail both refresh.

### 07 Delete

- Soft delete through the same predicate. A second delete of the same todo is a 404.
- Done when: an e2e test deletes a todo and then gets a 404 on detail and no entry in the list.
- UI: a confirm modal, hidden without `todo.delete`.

### 08 Events

Old quest 06 with its dependency changed. It returns to three finished use cases on purpose: the
player sees what adding an effect to existing slices costs.

### 09 Full-stack

What remains of old quest 08: one `test/fullstack/` spec that creates, edits and deletes a todo in a
browser, tests that leave no rows behind, and being able to say why each behaviour is tested at its
level. The per-slice e2e tests already exist by now.

## Tests in every use-case quest

Quests 02 and 04 to 07 each end with that slice's own tests in `use-cases/<verb>-<entity>/tests/`,
including a permission denial. The seeded limited user holds `todo.read`, so for list and detail the
denial uses the existing `USERS.viewer`, who has no todo permissions.

## Other files

- `docs/onboarding/README.md`: ten core quests, `Quest 00` to `Quest 09`, and one line saying that the
  quests build one use case fully before the next.
- `scripts/lib/tests/quests.unit.test.ts`: the expected core count goes from 9 to 10.
- The old `01` to `08` quest files are renamed or removed.

## Verification

`pnpm test:unit` (quest format, dependencies and repo paths), `pnpm lint`, and
`node scripts/onboarding-start.mjs <owner/repo> --dry-run` listing ten core and eight side quests in order.

## Left to the builder

- Quest prose and further-reading links, reusing the current text where it fits.
- Exact titles, if a clearer one comes up while writing.
