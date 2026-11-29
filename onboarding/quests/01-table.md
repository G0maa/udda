---
title: Table and Drizzle migration
track: core
order: 1
depends: []
---

## Goal
Add a `todo` table to the schema and migrate your local database. Udda keeps the schema in one Drizzle file, generates SQL from it and applies that SQL through the CLI, so you always review the migration before it runs. Design the columns yourself: an identifier, the todo's content, a done state, who owns it, and timestamps. Make deletion soft, as `contact` does.

## Look at
- `db/drizzle/schema.ts`
- `db/drizzle/columns.ts`
- `.claude/rules/db/migrations.md`

## Hints
- Run `pnpm db:generate`, then open the new `.sql` file and read it before applying it. Drizzle cannot know everything you meant.
- Apply it with `pnpm cli:dev migrate`. Udda never migrates on app startup; the rule file says why.
- Timestamp columns hold UTC and are exposed as ISO strings. Use the helpers in `columns.ts` instead of Drizzle's plain `timestamp`.
- Prefer a `uuid` that is safe to expose over a serial id in URLs; see how `contact` names its key.

## Done when
- [ ] `todo` is defined in `db/drizzle/schema.ts` with a soft-delete column and UTC timestamps.
- [ ] `pnpm db:generate` produced a new migration and you read the SQL.
- [ ] `pnpm cli:dev migrate` applies it to your local database without errors.
- [ ] `pnpm test:integration` passes, including `test/integration/migrations.test.ts`, which migrates a fresh database.

## Further reading
- [Drizzle: schema declaration](https://orm.drizzle.team/docs/sql-schema-declaration)
- [Drizzle: migrations](https://orm.drizzle.team/docs/migrations)
- [PostgreSQL: date/time types](https://www.postgresql.org/docs/current/datatype-datetime.html)
