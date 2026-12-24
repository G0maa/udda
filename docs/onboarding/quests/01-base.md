---
title: The feature's base, with its table, ids and permissions
track: core
order: 1
depends: [0]
---

## Goal
Lay the small base that every todo use case stands on: a `todo` table, a branded id, and permissions with a user who holds only some of them. Design the columns yourself: an identifier, the todo's content, a done state, who owns it, and timestamps. Make deletion soft, as `contact` does. Udda generates SQL from the schema and applies it through the CLI, so you always review a migration before it runs. Everything else (contract, queries, pages) waits until a use case needs it.

## Look at
- `server/features/contacts/contact.table.ts`
- `server/features/contacts/contact.schemas.ts` (starts with the brand)
- `server/db/schema.ts` (re-exports each feature's `<entity>.table.ts`)
- `server/db/columns.ts`
- `shared/app.permissions.ts`
- `server/db/seed/dev.sql`
- `test/support/env.ts`
- `test/integration/schema.integration.test.ts`
- `.claude/rules/db/migrations.md`

## Hints
- Run `pnpm db:generate`, then open the new `.sql` file and read it before applying it. Drizzle cannot know everything you meant.
- The brand goes in `todo.schemas.ts`, a file of its own beside the table: the contract is bundled for the browser and must not import the table.
- Spread `...timestamps` for `createdAt` and `updatedAt`, and use `timestamptzColumn` for any other point in time. Both are exposed as ISO strings.
- Brand foreign keys too, not only the todo's own id: the owner is a `UserUuid` from `@udda/platform/shared/user.uuid`. What could a caller mix up if both were plain strings?
- A new permission string grants nothing by itself. `Udda admin` already holds `all_permissions`, so it needs no change; a limited role living in a real database would get a new permission through a migration.
- Model your limited role and user on `Contact viewer` and `test-viewer` in the seed. Later quests use this user to prove that a write is refused.

## Done when
- [ ] The table is defined in `server/features/<feature>/<entity>.table.ts` and re-exported from `server/db/schema.ts`, with a soft-delete column, timestamps, a branded key and owner, and at least one optional column for the todo's content.
- [ ] `pnpm db:generate` produced a migration, you read its SQL, and `pnpm cli:dev migrate` applied it.
- [ ] `shared/app.permissions.ts` has `TODO_READ`, `TODO_CREATE`, `TODO_UPDATE` and `TODO_DELETE`.
- [ ] `pnpm cli:dev seed` creates a role that holds only `todo.read` and a user with that role, and the user is listed in `USERS` in `test/support/env.ts`.
- [ ] An integration test you wrote shows the table exists, and `pnpm test:integration` passes, including the test that migrates a fresh database.

## Further reading
- [Drizzle: schema declaration](https://orm.drizzle.team/docs/sql-schema-declaration)
- [Drizzle: migrations](https://orm.drizzle.team/docs/migrations)
- [PostgreSQL: date/time types](https://www.postgresql.org/docs/current/datatype-datetime.html)
