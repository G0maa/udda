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

1. **Contract:** `shared/contract/<entity>.ts` with zod input/output schemas and an `oc` procedure
   per endpoint (`.route({ method, path: '/v1/…', tags, summary })`), added to
   `shared/contract/index.ts`. Reference: `shared/contract/contact.ts`.
   Rule: `.claude/rules/server/procedure.md`.

2. **Table and migration:** add the table to `db/drizzle/schema.ts` (`utcTimestamp`, `isoDate`
   from `db/drizzle/columns.ts`), `pnpm db:generate`, read the SQL, `pnpm cli:dev migrate`.
   Rule: `.claude/rules/db/migrations.md`.

3. **Repository:** `server/features/<feature>/<entity>.repository.ts`, functions over
   `DrizzleExecutor`, soft delete through `alive()`, `utcNow`. Integration test next to it.
   Reference: `server/features/contacts/contact.repository.ts`, `server/db/utc-now.ts`.
   Rule: `.claude/rules/server/repository.md`.

4. **Errors and mappers:** `<entity>.errors.ts` (subclasses of the platform's `NotFoundApiError` …),
   `<entity>.mappers.ts` (row → DTO, input → values) with unit tests.
   Reference: `server/features/contacts/contact.errors.ts`, `contact.mappers.ts`.

5. **Use cases:** `server/features/<feature>/use-cases/<verb>-<entity>/`, one function each, the
   database first, writes in one transaction. Reference: `server/features/contacts/use-cases/`.
   Rule: `.claude/rules/server/use-case.md`.

6. **Procedures and permissions:** `<entity>.router.ts` with `requirePermissions('<entity>.<action>')`
   on each procedure, merged into `server/features/router.ts`. Grant the new permissions to the
   roles that need them in a migration (`role.permissions`), and give the e2e test users what
   the tests need. Reference: `server/features/contacts/contact.router.ts`.

7. **Events and subscribers:** `<entity>.events.ts` (`defineDomainEvent`), emitted in the use
   case's transaction; subscribers registered in `server/events/subscribers.ts`.
   Rule: `.claude/rules/server/events.md`.

8. **Jobs and search (only if needed):** a job contract + handler registered in `server/jobs/`;
   a Typesense collection + collector if the list needs search, synced through the entity event.
   Reference: `server/features/contacts/search/`, `server/features/exports/`.
   Rules: `.claude/rules/server/jobs.md`, `.claude/rules/server/search.md`.

9. **Client data:** `app/features/<feature>/<entity>.queries.ts` and `.mutations.ts` with keys
   under `['<feature>', …]`. Reference: `app/features/contacts/contact.queries.ts`.
   Rule: `.claude/rules/app/data-fetching.md`.

10. **Pages and components:** `app/pages/<feature>/index.vue` (+ `[<entity>Uuid].vue`),
    components in `app/features/<feature>/components/`, strings in both
    `i18n/locales/en.json` and `nl.json`, a navigation entry in the dashboard shell.
    Reference: `app/pages/contacts/index.vue`. Rule: `.claude/rules/app/pages-components.md`.

11. **End-to-end tests:** `test/e2e/<feature>.e2e.test.ts` against the built server (CRUD, permission
    denial with the viewer, error codes). Add a `test/fullstack/` spec only for behaviour that
    needs several processes (a job surviving a worker kill, realtime across replicas).
    Reference: `server/features/contacts/tests/contacts.e2e.test.ts`.

## Done when

```bash
pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration && pnpm test:e2e
```

all pass (stop the compose app services before e2e), the PR's CI run (which adds the full-stack suite) is green, and the feature works in `pnpm dev`
signed in as `admin@udda.local`.
