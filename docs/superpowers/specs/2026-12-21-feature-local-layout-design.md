# Feature-local layout: tables, contracts and file names

Issue #28 (sub-issue of #3). Siblings #29 (test layout), #30 (domain types) and #27 (quest order) come after this and are not done here.

## Intent

A feature folder should hold everything that belongs to it, so a reader (and an onboarding player copying `contacts`) finds a feature's table, contract and use cases in one place, and can tell files apart by name alone. Today tables sit in `server/db/schema.ts`, contracts in `shared/contract/<feature>.ts`, one operation's code (`contacts/contact.create.ts`) sits outside its slice, root wiring files share names (`router.ts`, `implementer.ts`, `index.ts`), and mapper names hide their direction.

## Goals

- Each feature's tables live in the feature, as `<entity>.table.ts`.
- Each operation's contract lives in its use-case slice, as `<verb>-<entity>.contract.ts`; entity-level zod schemas live at the feature root.
- Code that belongs to one operation moves into its slice.
- Feature and wiring files follow `<feature|entity|app>.<kind>.ts`, so no two of them share a basename.
- Contact mapper names show their direction.
- Paths leave room for #29: use-case tests go in `use-cases/<verb>-<entity>/tests/`, tests shared across use cases in `<feature>/tests/`.

## Non-goals

- `app/` (the Vue frontend): unchanged except import paths a move forces.
- Moving tests between folders, renaming `*.test.ts` (#29). Tests only change imports, except where a file they cover moves.
- Timestamps, branded uuids, permission constants (#30). Quest order (#27); quest text only gets path updates.
- Drizzle 1.0 / relational queries v2 (#31).
- `files` stays an app feature. Turning it into a layer like notifications is a separate change.
- Platform internals and Nuxt convention folders (`server/{plugins,utils,api,routes,middleware}`, `app/{pages,plugins,...}`): duplicate names there are normal in Nuxt, the folder carries the meaning.
- `test/fixtures/outside-app/`: a minimal app proving the layer works from outside; its names stay.

## Anti-goals

- A contract file that pulls server code into the browser bundle.
- A rename that changes behaviour, the database schema, the API (paths, OpenAPI spec) or a migration. `pnpm db:generate` after the move must produce no migration.

## Constraints

- Nuxt's import guard only blocks `app/` and `shared/` from importing `server/{api,routes,middleware,plugins}/` (checked in `nuxt/dist/index.mjs`, 4.6.4), so `shared/` may re-export from `server/features/**`.
- drizzle-kit reads exported tables from the `schema` file(s), including re-exports (Context7: `schema` takes a path, glob or array).
- `layers/platform` imports nothing from the app (unchanged).

## Approaches

**Tables.** (a) Tables in `<entity>.table.ts` per feature, `server/db/schema.ts` reduced to `export *` lines; drizzle-kit and `drizzle({ schema })` keep one entry. (b) A glob in `drizzle.config.ts` and no barrel: `useDrizzle` and the notifications factory then lose their single import. Picked (a).

**Relations.** `server/db/relations.ts` (v1 `relations()`, output of `drizzle-kit pull`) is imported by nothing, not passed to `drizzle()`, and no code calls `db.query`. Delete it. v2's `defineRelations` needs Drizzle 1.0 (still RC); tracked in #31.

**Contracts.** (A) Contracts and schemas in `shared/features/<feature>/`: keeps Nuxt's client/server split but the contract is away from its use case. (B) `<verb>-<entity>.contract.ts` beside each procedure in `server/`, re-exported from `shared/`, with a lint rule so contract and schema files import only client-safe code. Picked (B), as the Drizzle barrel does for tables; the lint rule covers the bundle risk.

**Names.** Extend the scheme the features already use (`contact.router.ts`, `exports.jobs.ts`) to the root wiring (`app.` prefix) and the notifications layer (`notifications.` / `notification.`).

## Design

### Tables

| Table(s) | New file |
|---|---|
| `contact` | `server/features/contacts/contact.table.ts` |
| `file` | `server/features/files/file.table.ts` |
| `user` | `server/features/users/user.table.ts` |
| `role`, `userRole` | `server/features/users/role.table.ts` |
| `typesenseSync` | `server/features/search/typesense-sync.table.ts` |
| `domainEventLog` | `server/events/domain-event-log.table.ts` |
| `exportStatus`, `exportType`, `exportTable` | `server/features/exports/export.table.ts` |
| `notificationTables`, `notification`, `userNotification` | `server/features/notifications/notification.table.ts` (calls `defineNotificationTables({ userUuid: user.uuid })`) |

`server/db/schema.ts` becomes `export * from` each file above (drop its `// Udda's database schema.` comment). `drizzle.config.ts` keeps `schema: './server/db/schema.ts'`. Exported names stay the same, so `import { contact } from '~~/server/db/schema'` keeps working; repositories may switch to the feature file, builder's call (pick one and apply it everywhere).

The notifications layer's `server/db/schema.ts` becomes `server/db/notification.tables.ts` (it defines two tables via a factory).

### Contracts and schemas

Per feature:

- `<feature>/<entity>.schemas.ts`: every zod schema and inferred type of the entity (input, detail, index item, list query). Entity-level, used by several operations and by `app/`.
- `<feature>/use-cases/<verb>-<entity>/<verb>-<entity>.contract.ts`: one exported `oc.route(...)` built from those schemas, named `<verb><Entity>Contract` (e.g. `createContactContract`).
- `<feature>/<entity>.contract.ts`: the map of the operation contracts, same keys as today (`contactContract = { list, create, get, update, delete, export }`), mirroring `<entity>.router.ts`.

| Today | Moves to |
|---|---|
| `shared/contract/contact.ts` | `contacts/contact.schemas.ts`, `contacts/contact.contract.ts`, `contacts/use-cases/{view-contact-index,create-contact,view-contact-detail,update-contact,delete-contact}/*.contract.ts`; `export` → `exports/use-cases/request-contact-export/request-contact-export.contract.ts` |
| `shared/contract/file.ts` | `files/file.schemas.ts`, `files/file.contract.ts`, `files/use-cases/{create-file,confirm-file-upload,download-file}/*.contract.ts` |
| `shared/contract/export.ts` | `exports/export.schemas.ts`, `exports/export.contract.ts`, `exports/use-cases/view-export/view-export.contract.ts` |
| `shared/contract/me.ts` | `me/me.schemas.ts`, `me/me.contract.ts`, `me/use-cases/view-me/view-me.contract.ts` |
| `shared/contract/{address,monetary,pagination}.ts` | `shared/schemas/{address,monetary,pagination}.schema.ts` (cross-feature kernel, stays in `shared/`) |
| `shared/contract/index.ts` | `shared/app.contract.ts`: the `contract` map and `Contract` type as today, plus `export *` of every `<entity>.schemas.ts` so `app/` imports types from one place |

Map each operation to its slice by the procedure that implements it (e.g. `contacts.list` → `view-contact-index`). `shared/contract/` is deleted. Cross-feature imports between contract and schema files are expected and allowed (`contact.contract.ts` imports the exports slice's `request-contact-export.contract.ts`, as `contact.router.ts` does its procedure; `contact.schemas.ts` imports `file.schemas.ts`).

`app/` import paths change from `#shared/contract/<x>` and `#shared/contract` to `#shared/app.contract`, `AddressDto` from `#shared/schemas/address.schema`. Nothing else in `app/` changes.

The notifications layer keeps its contract in `layers/notifications/shared/` (a layer's `shared/` is its public API), renamed to `notifications.contract.ts`; it is not split per use case here.

**Lint guard.** In `eslint.config.*`, files matching `**/*.contract.ts` and `**/*.schemas.ts` / `**/*.schema.ts` may import only `zod`, `@orpc/contract`, `#shared/**`, and other `*.contract` / `*.schemas` files (relative). Anything else is an ESLint error. Implementation (`no-restricted-imports` patterns with negation, or `import/no-restricted-paths`) is the builder's call; it must fail on, e.g., importing a `*.repository` or `drizzle-orm` from a contract file (verify once by hand).

### One-operation code into its slice

- `contacts/contact.create.ts` → `createContactInTx` moves into `contacts/use-cases/create-contact/create-contact.use-case.ts` beside `createContact`. `inbound/.../process-inbound-event.use-case.ts` imports it from there.

### Mappers

`contacts/contact.mappers.ts` stays. Renames: `toContactValues` → `requestToContactRow`, `toContactDetailDto` → `contactRowToDetailResponse`. Update callers and `contacts/tests/contact.mappers.test.ts` (describe names too). `files/file-presigner.ts`'s `toFileDto` is out of scope.

### Root wiring and layer names

| Today | New |
|---|---|
| `server/features/router.ts` | `server/features/app.router.ts` |
| `server/features/implementer.ts` | `server/features/app.implementer.ts` |
| `server/jobs/index.ts` | `server/jobs/app.jobs.ts` |
| `server/jobs/handlers.ts` | `server/jobs/app.job-handlers.ts` |
| `server/events/subscribers.ts` | `server/events/app.subscribers.ts` |
| `server/events/bus.ts` | `server/events/app.bus.ts` |
| `layers/notifications/server/router.ts` | `notifications.router.ts` |
| `layers/notifications/server/implementer.ts` | `notifications.implementer.ts` |
| `layers/notifications/server/jobs.ts` | `notifications.jobs.ts` |
| `layers/notifications/server/job-handlers.ts` | `notifications.job-handlers.ts` |
| `layers/notifications/server/subscribers.ts` | `notifications.subscribers.ts` |
| `layers/notifications/server/errors.ts` | `notification.errors.ts` |
| `layers/notifications/server/events.ts` | `notification.events.ts` |
| `layers/notifications/server/config.ts` | `notifications.config.ts` |
| `layers/notifications/shared/contract.ts` | `notifications.contract.ts` |
| `layers/notifications/shared/topics.ts` | `notifications.topics.ts` |

Unchanged on purpose: `server/db/{drizzle,columns}.ts` (one per database folder), `server/cli.ts`, `shared/realtime/topics.ts`, Nuxt convention folders, platform internals.

### Docs and harness

Update every path these moves touch: `AGENTS.md` layout table, `.claude/rules/**` (prose, examples and `paths:` globs, e.g. `procedure.md` globs `shared/contract/**` → `**/*.contract.ts`, `**/*.schemas.ts`; `db/migrations.md` "edit `schema.ts`" → "the feature's `<entity>.table.ts`, re-exported from `server/db/schema.ts`"), `.claude/skills/full-stack-feature/SKILL.md`, `docs/onboarding/quests/*.md` (paths only). Earlier specs under `docs/superpowers/specs/` are history and stay. `test/harness/harness.test.ts` must still pass (it fails on rule globs matching nothing and stale paths).

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e` pass.
- `pnpm db:generate` produces no new migration.
- The OpenAPI document served by the API is byte-identical before and after: save it from the running app on `main` before the first move, diff at the end.
- `pnpm build` succeeds; `node scripts/prove-outside-layer.mjs both` passes (the layer renames touch what the app imports).
- The lint guard rejects a deliberate bad import in a contract file (checked once, not committed).
- `git grep -n "shared/contract\b\|contact\.create'\|db/relations"` finds nothing outside `docs/superpowers/specs/` and history.

## Left to the builder

- Whether repositories import tables from `server/db/schema` or the feature's `.table.ts` (one convention, stated in `.claude/rules/server/repository.md`).
- The exact ESLint mechanism for the guard.
- Commit granularity (one move per commit is fine); full-stack suite runs in CI.
