---
paths:
  - 'server/db/**/*'
  - 'server/**/*.table.ts'
  - 'drizzle.config.ts'
  - 'layers/*/server/db/**/*.ts'
---

# Schema and migrations (Drizzle)

`server/db/schema.ts` re-exports the feature tables (`server/features/<feature>/<entity>.table.ts`, `server/events/domain-event-log.table.ts`), `server/db/migrations/*.sql` the migrations (one baseline + changes),
`server/db/seed/dev.sql` dev/test data loaded by `cli seed`.

## Change the schema, generate, then read the SQL

1. Edit the feature's `<entity>.table.ts`, re-exported from `server/db/schema.ts` (a new table file gets an `export *` there), or a layer's, e.g. `layers/notifications/server/db/notification.tables.ts`.
2. `pnpm db:generate` writes `server/db/migrations/NNNN_<name>.sql` and its snapshot under `meta/`.
3. Read the generated SQL and fix what drizzle-kit can't know (data moves, enum conversions, order).
4. `pnpm cli:dev migrate` applies it locally; `pnpm test:integration` includes
   `test/integration/migrations.integration.test.ts`, which migrates a brand-new database from scratch.

## All pending migrations run in one transaction

```sql
-- WRONG — 0005 adds the value, 0006 uses it: on a new database both run in one transaction
ALTER TYPE "export_status" ADD VALUE 'cancelled';                    -- 0005
INSERT INTO export (status, type, requested_by_user_uuid) VALUES ('cancelled', 'contact_csv', '…');  -- 0006 → ERROR 55P04
```

Why: drizzle's migrator wraps every pending file in one transaction, and Postgres refuses to use
an enum value added in the same transaction (55P04). A database that applies 0005 and 0006 on
different days works, which hides the bug until a fresh deploy. Convert the column to `text` (or
recreate the type) instead, and let `migrations.integration.test.ts` prove it.

## Destructive changes convert before they delete

When a migration drops enum values or rows, change the column type first and delete the rows
after, so no step depends on the old type.

## Never migrate on app startup

```ts
// WRONG — a Nitro plugin that migrates: two replicas race, a failed migration crash-loops the app
export default defineNitroPlugin(async () => { await migrate(useDrizzle(), { migrationsFolder }) })
```

Migrations, pg-boss queues, search collections and outbound streams are created by
`cli.mjs migrate` (`layers/platform/cli/migrate.command.ts`), run once per deploy as a job
(compose service `migrate`; dev: `pnpm cli:dev migrate`).

## Timestamps and dates are ISO strings

Spread `...timestamps` for `created_at` / `updated_at`, and use `timestamptzColumn` and `isoDate`
for other columns (app tables: `server/db/columns.ts`; layers:
`@udda/platform/server/lib/columns`): `timestamp(3) with time zone` exposed as an ISO 8601 string,
and `date` as `YYYY-MM-DD`. Why: contracts send ISO strings, and the column holds exactly the value
the API returns, so the two compare equal.

When a column's type changes, read what the old values meant: `timestamp` to `timestamptz` needs
`USING "<column>" AT TIME ZONE 'UTC'` added by hand, else Postgres reads old values in the
session's zone. Never add it to a column that is already `timestamptz`: it would shift the values.
