---
name: full-stack-feature
description: Add a new feature or entity end to end (contract, table, use cases, procedures, events, jobs, UI, tests) the way the contacts module does it. Use when building a new feature, resource or CRUD module, or extending one across server and client.
---

# Full-stack feature

The `contacts` module is the reference implementation: for each step, open the named file and
follow it. The path-scoped rule for each step loads when you open matching files; it holds the
WRONG/RIGHT detail. Work test-first at every step (`.claude/rules/tests.md`).

Throughout, `<feature>` is plural (`contacts`), `<entity>` singular (`contact`).

## Steps

1. **Contract:** in the feature, `<entity>.schemas.ts` (starts with the branded `<Entity>Uuid` zod schema and
   type, used wherever the id appears; then only zod schemas that several slices, a feature-root file or another feature use),
   `use-cases/<verb>-<entity>/<verb>-<entity>.contract.ts` (the operation's own zod schemas and one `oc` route per endpoint:
   `.route({ method, path: '/v1/…', tags, summary })`) and `<entity>.contract.ts` (the map of them),
   added to `shared/app.contract.ts`. Reference: `server/features/contacts/contact.schemas.ts`,
   `contact.contract.ts`, `use-cases/create-contact/create-contact.contract.ts`.
   Rule: `.claude/rules/server/procedure.md`.

2. **Table and migration:** add `server/features/<feature>/<entity>.table.ts` (`...timestamps`,
   `timestamptzColumn`, `isoDate` from `server/db/columns.ts`; `uuid().$type<<Entity>Uuid>()` on primary
   and foreign keys), re-export it from `server/db/schema.ts`, `pnpm db:generate`, read the SQL, `pnpm cli:dev migrate`.
   Rule: `.claude/rules/db/migrations.md`.

3. **Repository:** `server/features/<feature>/<entity>.repository.ts` holds only what two or more
   slices share (`<Entity>Row`, `<Entity>Values`, `alive()`, `insert<Entity>`); a query one action
   uses goes in that slice's `<action>.repository.ts`. Functions over `DrizzleExecutor`, soft
   delete through `alive()`. Reference:
   `server/features/contacts/contact.repository.ts`,
   `server/features/contacts/use-cases/update-contact/update-contact.repository.ts`.
   Rule: `.claude/rules/server/repository.md`.

4. **Errors and shared mappers (feature root):** `<entity>.errors.ts` (subclasses of the platform's
   `NotFoundApiError` …), `<entity>.mappers.ts` (`requestTo<Entity>Row`, as in `contact.mappers.ts`; a mapper one action uses goes in its slice, as `view-contact-detail.mapper.ts`) with unit tests (`*.unit.test.ts`) in
   `tests/`. Reference: `server/features/contacts/contact.errors.ts`, `contact.mappers.ts`.

5. **Slices:** one folder per action, `server/features/<feature>/use-cases/<verb>-<entity>/`, with
   `<action>.use-case.ts` (one function, database first, writes in one transaction), its
   `<action>.procedure.ts`, an optional `<action>.repository.ts` and a `tests/` folder. Slices never
   import each other: code two slices need lives at the feature root, and a feature imports another feature's root files only. Two use cases that do the same steps each keep their own copy until that causes a bug. Exceptions: `contacts.registry.ts` / `contact.contract.ts` import the export slice's procedure / contract.
   Reference: `server/features/contacts/use-cases/`. Rule: `.claude/rules/server/use-case.md`.

6. **Procedures and permissions:** each `<action>.procedure.ts` is
   `authed.<feature>.<name>.use(requirePermissions(PERMISSIONS.<ENTITY>_<ACTION>)).handler(…)` calling the
   use case. The router is only a map of these procedures in `<feature>.registry.ts`, merged into
   `server/features/app.router.ts`. Add each new permission to `shared/app.permissions.ts`, use the
   constant, then grant it to the roles that need it in a
   migration (`role.permissions`), and give the e2e test users what the tests need.
   Reference: `server/features/contacts/contacts.registry.ts`.

7. **Events and subscribers:** `<entity>.events.ts` (`defineDomainEvent`, content holding branded ids) at the root, emitted in the
   use case's transaction. A subscriber is a slice (`use-cases/<action>/<action>.subscriber.ts`),
   registered from `register<Entity>Subscribers()` in `<feature>.registry.ts`, which
   `server/events/app.subscribers.ts` calls. Reference: `server/features/contacts/contacts.registry.ts`.
   Rule: `.claude/rules/server/events.md`.

8. **Jobs and search (only if needed):** a job is a slice with `<action>.job.ts` and
   `<action>.job-handler.ts` (a `.cron.ts` beside it for a schedule, plus a `cron-*` compose
   service); list contracts in `<feature>.jobs.ts` and handlers in `<feature>.registry.ts`, which
   `server/jobs/app.jobs.ts` and `server/jobs/app.job-handlers.ts` spread. A Typesense collection + collector
   go in `<feature>/search/`, registered in `server/features/search/search-collections.ts`, synced
   through the entity event. Reference: `server/features/exports/`, `server/features/contacts/search/`.
   Rules: `.claude/rules/server/jobs.md`, `.claude/rules/server/search.md`.

9. **Client data:** `app/features/<feature>/<entity>.queries.ts` and `.mutations.ts` with keys
   under `['<feature>', …]`, and `<entity>.types.ts` naming the types from `ContractInputs` and `ContractOutputs`.
   Reference: `app/features/contacts/contact.queries.ts`, `contact.types.ts`.
   Rule: `.claude/rules/app/data-fetching.md`.

10. **Pages and components:** `app/pages/<feature>/index.vue` (+ `[<entity>Uuid].vue`),
    components in `app/features/<feature>/components/`, strings in both
    `i18n/locales/en.json` and `nl.json`, a navigation entry in the dashboard shell.
    Reference: `app/pages/contacts/index.vue`. Rule: `.claude/rules/app/pages-components.md`.

11. **End-to-end tests:** one `<verb>-<entity>.e2e.test.ts` per slice in
    `use-cases/<verb>-<entity>/tests/` against the built server (the slice's behaviour, permission
    denial with the viewer, error codes), with setup helpers in `<feature>/tests/`; a flow across features goes in
    `test/e2e/`. Add a `test/fullstack/` spec only for behaviour that
    needs several processes (a job surviving a worker kill, realtime across replicas).
    Reference: `server/features/contacts/use-cases/create-contact/tests/create-contact.e2e.test.ts`.

## Done when

```bash
pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration && pnpm test:e2e
```

all pass (stop the compose app services before e2e), the PR's CI run (which adds the full-stack suite) is green, and the feature works in `pnpm dev`
signed in as `admin@udda.local`.
