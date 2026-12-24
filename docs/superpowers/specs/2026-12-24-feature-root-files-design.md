# Fewer files at the root of a feature

Issue #40 (from #3). Status: approved, layout B picked on 2026-12-24. #39, #41 and #42 follow and are not done here.

## Intent

`contacts` and `exports` show 10 files at the feature root and `files` shows 9, before a reader opens a use case. In the playthrough that was an immediate turn-off. Several of those files are 4-7 line lists. An onboarding player also creates each of them by hand, so the aim is fewer files to write, not only fewer to see.

## Goals

- Every file at a feature root earns its place: it holds something a reader looks for by name.
- One layout for every feature in `server/features/` and for `layers/notifications`.
- Adding a use case touches at most two lists in its feature (three with a job contract).

## Non-goals

- Merging the per-operation contracts. Each use case is developed separately and keeps its own `.contract.ts`.
- What #39, #41 and #42 change (see "What follows").
- `app/`, `layers/platform` (its `shared/user.uuid.ts` stays), the central lists in `server/{events,jobs}/` and `app.router.ts`.
- Any change to the API, the database, event names or job names.

## What limits the grouping

The limits in #40, checked against the code and in a scratch copy:

| Limit | Finding |
|---|---|
| The contract is bundled for the browser, the router imports the database | Holds. They can't share a file. |
| A brand in `.table.ts` pulls Drizzle into the browser | Holds. `.schemas.ts` is safe, because tables import the brand as a type only. |
| Job contracts are bundled into `cli.mjs` without Nuxt aliases | Holds, and it also affects the brands: a job contract that imports a brand from a `.schemas.ts` using `#shared` fails with `Could not resolve "#shared/…"`. An `imports` entry in `package.json` fixes it. |
| Job handlers run only in the worker | True, but no limit. `server/plugins/jobs.ts` imports every handler in every role, and `startJobWorkers` checks the role when it runs. Handlers can share a file with the router and subscribers. |
| *New:* the contract map can't hold the feature's schemas | Slice contracts import the schemas and the map imports the slice contracts. Merged, the app crashes on load: `Cannot access 'ContactInputSchema' before initialization`. |

The last row also applies to events with subscribers, and to a shared job contract (`export-contacts.job.ts`) with `exports.jobs.ts`. **A file that slices import can't be merged with a file that imports slices.**

## Approaches

Files at the root, folders not counted:

| | Today | A. Folder | B. Registry | C. Registry + `common/` |
|---|---|---|---|---|
| `contacts` | 10 | 7 | 8 | 2 |
| `exports` | 10 | 5 | 8 | 3 |
| `files` | 9 | 7 | 8 | 2 |
| `layers/notifications/server` | 8 | 4 | 6 | 3 |
| Files in all four, root and new folder | 37 | 37 | 30 | 30 |

### A. Move the lists into a folder

Nothing merges. The contract map, router, subscribers, jobs and job handlers move to `wiring/`.

```
contacts/                    exports/                     layers/notifications/server/
  contact.errors.ts            export-contacts.job.ts       notification.errors.ts
  contact.events.ts            export.errors.ts             notification.events.ts
  contact.mappers.ts           export.events.ts             notifications.config.ts
  contact.repository.ts        export.table.ts              notifications.implementer.ts
  contact.schemas.ts           export.uuid.ts               wiring/
  contact.table.ts             wiring/                        notifications.router.ts
  contact.uuid.ts                export.contract.ts           notifications.subscribers.ts
  wiring/                        export.router.ts             notifications.jobs.ts
    contact.contract.ts          exports.subscribers.ts       notifications.job-handlers.ts
    contact.router.ts            exports.jobs.ts            db/ plugins/ tests/ use-cases/
    contact.subscribers.ts       exports.job-handlers.ts
  search/ tests/ use-cases/    tests/ use-cases/
```

- For: no bundling question at all; only import paths change.
- Against: it hides the files instead of removing them. The player still writes every 4-line list, and adding one use case still means opening several of them.

### B. One registry per feature (picked)

The server-only lists (router, subscribers, job handlers) merge into `<feature>.registry.ts`. The brand moves into `<entity>.schemas.ts`.

```
contacts/                    exports/                     layers/notifications/
  contact.contract.ts          export-contacts.job.ts       server/
  contact.errors.ts            export.contract.ts             notification.errors.ts
  contact.events.ts            export.errors.ts               notification.events.ts
  contact.mappers.ts           export.events.ts               notifications.config.ts
  contact.repository.ts        export.schemas.ts              notifications.implementer.ts
  contact.schemas.ts           export.table.ts                notifications.jobs.ts
  contact.table.ts             exports.jobs.ts                notifications.registry.ts
  contacts.registry.ts         exports.registry.ts            db/ plugins/ tests/ use-cases/
  search/ tests/ use-cases/    tests/ use-cases/            shared/
                                                              notification.schemas.ts
                                                              notifications.contract.ts
                                                              notifications.topics.ts
```

- For: seven files are gone, not moved. The registry shows on one screen what a feature does on the server: its endpoints, its reactions and its jobs. No extra folder level.
- Against: 8 is better than 10, not small. Loading one list loads all three, so the procedures now load at startup in every role instead of on the first request.

### C. Registry, plus a folder for shared code

B, and then everything slices share moves to `common/`. Only what the app imports stays at the root.

```
contacts/                    exports/                     layers/notifications/server/
  contact.contract.ts          export.contract.ts           notifications.jobs.ts
  contacts.registry.ts         exports.jobs.ts              notifications.registry.ts
  common/                      exports.registry.ts          notifications.config.ts
    contact.errors.ts          common/                      common/
    contact.events.ts            export-contacts.job.ts       notification.errors.ts
    contact.mappers.ts           export.errors.ts             notification.events.ts
    contact.repository.ts        export.events.ts             notifications.implementer.ts
    contact.schemas.ts           export.schemas.ts          db/ plugins/ tests/ use-cases/
    contact.table.ts             export.table.ts
  search/ tests/ use-cases/    tests/ use-cases/
```

- For: the shortest root.
- Against: the table, schemas and events are what a reader looks for first, and they end up behind a vague folder name. It writes no fewer files than B, and nearly every import gets longer.

### Recommendation: B

A only moves files, while B removes them, and what remains at the root is distinct by name. C's folder can be added on top of B later as a pure move, if 8 still feels like too many.

Two merges were rejected. The contract, router and subscribers in one file, as #40 suggests, would put the database in the browser bundle. Listing the operations straight in `shared/app.contract.ts` and `app.router.ts` would make every new use case edit shared files.

## Design

### Registry

`<feature>.registry.ts` is server-only and holds up to three exports, in this order, leaving out what the feature doesn't have:

```ts
// server/features/exports/exports.registry.ts
export const exportRouter = {
  get: viewExportProcedure,
}

export function registerExportSubscribers(): void {
  registerNotifyExportSubscriber()
}

export const exportJobHandlers = [exportContactsJobHandler, failContactExportJobHandler]
```

- Export names stay as they are. `app.router.ts`, `app.subscribers.ts`, `app.job-handlers.ts`, the layer's plugin and the tests change their import path only.
- The name is always plural, like the folder, also when there is only a router (`files`, `me`).
- **No slice, root file or job contract imports a registry.** Only the central lists, a layer's plugin and tests do. That keeps it free of cycles and out of `cli.mjs`.

| Registry | Replaces |
|---|---|
| `contacts/contacts.registry.ts` | `contact.router.ts`, `contact.subscribers.ts` |
| `exports/exports.registry.ts` | `export.router.ts`, `exports.subscribers.ts`, `exports.job-handlers.ts` |
| `files/files.registry.ts` | `file.router.ts` |
| `me/me.registry.ts` | `me.router.ts` |
| `search/search.registry.ts` | `search.job-handlers.ts` |
| `inbound/inbound.registry.ts` | `inbound.job-handlers.ts` |
| `layers/notifications/server/notifications.registry.ts` | `notifications.router.ts`, `notifications.subscribers.ts`, `notifications.job-handlers.ts` |

`server/features/{users,notifications}` have none of these lists and don't change.

### Brands

`ContactUuid` and `FileUuid` move into the existing `contact.schemas.ts` and `file.schemas.ts`. `export.uuid.ts` and the layer's `shared/notification.uuid.ts` become `export.schemas.ts` and `notification.schemas.ts`. Every entity then has a schemas file that starts with its brand.

The rule that schemas belong to the slice that uses them stays. `<entity>.schemas.ts` holds the brand plus what several slices, a root file or another feature use.

The root `package.json` gets:

```json
"imports": { "#shared/*": "./shared/*.ts" }
```

This is Node's own mechanism, which esbuild and `tsx` follow, so `#shared` also resolves in `cli.mjs` and `cli:dev`. Nuxt's alias keeps handling it in the app. `~~/` and auto-imports still don't work in job contracts; change their header comments and `jobs.md` to say so.

### What stays

- `<entity>.contract.ts`: the browser-safe map (see the limits).
- `<feature>.jobs.ts`: `cli.mjs` bundles it.
- `export-contacts.job.ts` and `process-inbound-event.job.ts`: job contracts that several slices import.
- `errors`, `events`, `repository`, `table`, `mappers`, `file-presigner.ts`: each is one thing, imported by name.

### Docs and checks

- `.claude/CLAUDE.md`: the layout table.
- Rules: `procedure.md`, `events.md`, `jobs.md`, `repository.md`, `use-case.md`. Replace the globs for the old lists with `server/features/**/*.registry.ts` and `layers/*/server/*.registry.ts` in the first three. `jobs.md` keeps a glob that matches `app.job-handlers.ts`. State the rule on who may import a registry in `use-case.md`.
- The `full-stack-feature` skill: steps 1, 5, 6, 7 and 8.
- Quests: 01, 02, 08, side-attachments, side-csv-export, side-reminders. Quest 01 says to put the brand in `todo.schemas.ts`; quest 02's hint about `contact.schemas.ts` needs rewording, since the player's file now exists already.
- `eslint.config.mjs`: remove `uuid` from the allowed relative imports. Keep the `**/*.uuid.ts` files glob for the platform's `user.uuid.ts`, which is allowed through `@udda/*/shared/`. Add a `no-restricted-imports` pattern that keeps `*.registry` out of `use-cases/`, leaving the contract rule's own patterns in place for contract files.
- `test/harness/harness.unit.test.ts`: no new check. It already fails on the old globs and paths.
- `contacts/tests/contact.uuid.unit.test.ts` becomes `contact.schemas.unit.test.ts`.

## What follows

- **#39:** the lint rule for `app/` allows `*.schemas` instead of `*.uuid`. Moving `create-notification` to the layer's `server/` root makes that root 7 files. The layer's slice contracts import `NotificationUuid` from `shared/notification.schemas.ts`.
- **#41:** removes `requestToContactRow` but keeps `DISCOUNT_PRECISION` and `toDiscountAmount()`. Whether those still need `contact.mappers.ts` is decided there; if not, `contacts` drops to 7.
- **#42:** event names have a place in `<entity>.events.ts`, which this design leaves alone.

## Verification

Tried in a scratch copy with B applied to every feature and the layer: typecheck, `pnpm build` and the unit tests outside the harness pass; `pnpm db:generate` finds no changes; no Drizzle code is in the browser bundle; the registries load in Vitest outside Nitro. Two harness tests fail, on the old globs and paths in the docs, as they should. Integration, e2e and full-stack were not run, and neither was the built server.

For the real change:

- `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` and `pnpm build` pass locally. Integration, e2e and full-stack run in CI on the PR.
- `pnpm db:generate` produces no migration, and the OpenAPI document is identical before and after.
- `node scripts/prove-outside-layer.mjs both` passes.
- Once, by hand: a job contract that imports a brand from `contact.schemas.ts` bundles, and a slice that imports a registry fails lint.
- `git grep` finds the old file names only in earlier specs and plans.

## Left to the builder

- One PR. Suggested commits: registries, brands with the `package.json` line, docs. Import paths are one scripted replacement; afterwards merge the duplicate imports ESLint reports (`import/no-duplicates`) in four contract files.
- Player repos made from the template don't change by themselves; that is out of scope here.
