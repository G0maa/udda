---
title: Table and Drizzle migration
track: core
order: 1
depends: [0]
---

## Goal
Add a `todo` table to the schema and migrate your local database. Udda keeps the schema in one Drizzle file, generates SQL from it and applies that SQL through the CLI, so you always review the migration before it runs. Design the columns yourself: an identifier, the todo's content, a done state, who owns it, and timestamps. Make deletion soft, as `contact` does.

## Look at
- `server/db/schema.ts` (re-exports each feature's `<entity>.table.ts`)
- `server/db/columns.ts`
- `.claude/rules/db/migrations.md`
- `test/integration/schema.integration.test.ts`

## Hints
- Run `pnpm db:generate`, then open the new `.sql` file and read it before applying it. Drizzle cannot know everything you meant.
- Apply it with `pnpm cli:dev migrate`. Udda never migrates on app startup; the rule file says why.
- Timestamp columns hold UTC and are exposed as ISO strings. Use the helpers in `columns.ts` for new columns; some older tables in the schema still use plain `timestamp`, so don't copy those.
- Be careful with column defaults: `contact` defaults its timestamps to `now()`, which is cast with the session time zone. Quest 3 writes UTC explicitly, so decide on a default that agrees with it.
- Prefer a `uuid` that is safe to expose over a serial id in URLs; see how `contact` names its key.

## Done when
- [ ] `todo` is defined in a `todo.table.ts` in its feature folder and re-exported from `server/db/schema.ts` with a soft-delete column and UTC timestamps.
- [ ] `pnpm db:generate` produced a new migration and you read the SQL.
- [ ] `pnpm cli:dev migrate` applies it to your local database without errors.
- [ ] You wrote an integration test that checks the `todo` table exists after migration, in the style of `test/integration/schema.integration.test.ts`.
- [ ] `pnpm test:integration` passes with your test and `test/integration/migrations.integration.test.ts`, which migrates a fresh database.

## Further reading
- [Drizzle: schema declaration](https://orm.drizzle.team/docs/sql-schema-declaration)
- [Drizzle: migrations](https://orm.drizzle.team/docs/migrations)
- [PostgreSQL: date/time types](https://www.postgresql.org/docs/current/datatype-datetime.html)
