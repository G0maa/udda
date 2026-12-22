# Domain types design: timestamps, permissions, uuids

Issue #30 (sub-issue of #3). #27 rewrites the quests on top of this. One PR, branch `refactor/domain-types`, on top of #34 (test layout).

## Intent

A player copies the reference module by hand, so its patterns must be right and short to type. Today three of them rely on memory: which `now()` to write, how a permission is spelled, and which of two `string` ids comes first. This design moves each one into a type or a column definition.

## What was checked

| Claim in #30 | Finding | Decision |
|---|---|---|
| Timestamps are unusual and set by hand | True. `now()` in a `timestamp` column was 2 h off in a session set to Africa/Cairo. It is latent, because the database runs in UTC. Four column styles exist; `file`, `domain_event_log`, `typesense_sync` and the notification tables already use `timestamptz` | Change |
| Uuids are not branded | True. No bug found. 117 lines declare one in 76 files (86 lines outside tests). `deleteContact(db, contact, actor)` and `markNotificationAsRead(user, notification)` order their ids differently, and both compile when swapped | Change, server side |
| Permissions are string literals | True, except in the notifications layer. A typo locks out limited users while admin passes (`all_permissions`), and no test covers update or delete with a limited user | Change |

## Goals

- New tables get correct `created_at` / `updated_at` from one spread; repositories never mention them.
- Permissions are read from one file; a misspelled constant does not compile, on the server or in a page.
- Passing the wrong entity's id to a function, a `where` or a foreign key does not compile.
- API responses, the OpenAPI document, event and job payloads stay the same at runtime.

## Non-goals

- Drizzle 1.0 (#31) and the quest order (#27).
- Branding client code, route params or job input.
- Rejecting raw permission strings: the user decided that guardrail is too much.
- Per-user time zones (see "Keep in mind").
- A zero-downtime migration: no copy of Udda runs in production.

## Constraints

- A slice can still be worked on alone. The shared edits are one line each in a list that already works that way.
- `layers/platform` imports nothing from the app.
- Job contracts and table files are bundled into the CLI, so what they import at runtime uses relative paths or package names only.
- Migrations run through the CLI.

## Approaches

**Timestamps**
- *Fix the default only* (`default(utcNow)`): smallest, but every update must still remember `utcNow`, and raw `now()` stays a trap.
- *Database trigger for `updated_at`:* also covers raw SQL, but hides behaviour in a migration that a player has to copy per table.
- **Picked: `timestamptz(3)` with a shared helper and `$onUpdate`.** This is the pattern in the Drizzle docs. Its cost is one migration, and raw SQL updates must still set `updated_at`.

**Permissions**
- *TypeScript `enum` / `const enum`:* gives the same names, but enums don't work with Node's type stripping, and TypeScript's handbook suggests `as const` objects instead.
- *One constant per feature:* keeps a slice self-contained, but the user prefers one place to read them all.
- *A marked `Permission` type that rejects raw strings:* dropped by the user as too much guardrail.
- **Picked by the user: one file with every permission,** as constants (`CONTACT_READ`) in a plain `as const` object.

**Uuids**
- *Plain strings:* nothing to learn, swaps stay invisible.
- *Brand input and output (`inout`):* also catches wrong ids from the client and in enqueued jobs, but every route param and many tests need a `.parse()`.
- **Picked by the user: brand on the server,** with zod's default direction (output only).

## 1. Timestamps

`layers/platform/server/lib/columns.ts` (new) takes over `timestamptzColumn` and `parseTimestamptz` from `layers/notifications/server/db/columns.ts`, which is deleted, and adds:

```ts
export const timestamps = {
  createdAt: timestamptzColumn('created_at').default(sql`now()`).notNull(),
  updatedAt: timestamptzColumn('updated_at').default(sql`now()`).$onUpdate(() => sql`now()`).notNull(),
}
```

`server/db/columns.ts` re-exports both through a relative import and keeps `isoDate`; `utcTimestamp` and its two functions go. `server/db/utc-now.ts` is deleted.

- **Tables:** `contact`, `export`, `user`, `role` and `file` spread `...timestamps`. Every other timestamp column uses `timestamptzColumn`, including `deleted_at`, `domain_event_log.created_at` and `typesense_sync.last_synced_at`.
- **Writes:** inserts and updates drop `createdAt` / `updatedAt`. A soft delete sets only ``deletedAt: sql`now()` ``; `$onUpdate` sets `updated_at`.
- **Values:** the custom column stays because Drizzle's `mode: 'string'` returns `2026-12-22 08:36:28.949+02`, which `z.iso.datetime()` rejects.
- **Precision:** `timestamp(3) with time zone` for every Drizzle column, decided by the user. The database then holds exactly the value the API returns, so the two compare equal. The existing `timestamptz` columns get `(3)` too, which keeps one style. The notifications cursor keeps reading the raw column; only its comment about microseconds changes.

**Verified on 0.45.4:** `update().set({ name })` produces `set "name" = $1, "updated_at" = now()`, also in `onConflictDoUpdate`; an insert uses the column default.

### Migration

One migration, 18 columns.

Ten change type: `contact` (3), `export` (2), `user` (3), `role` (2). drizzle-kit does not know what the old values meant, so add `USING` to each of these by hand:

```sql
ALTER TABLE "contact" ALTER COLUMN "created_at" SET DATA TYPE timestamp(3) with time zone USING "created_at" AT TIME ZONE 'UTC';
```

Without it Postgres reads old values in the session's zone; in a Cairo session the probe moved existing rows by 2 h. The `now()` defaults survive the change.

Eight only gain precision: `file` (3), `user_notification` (2), `domain_event_log`, `notification` and `typesense_sync` (1 each). They are `timestamptz` already, so they need no `USING`; `AT TIME ZONE` there would be wrong. Existing values round to milliseconds. `platform.inbound_event` is raw SQL in the platform, not Drizzle, and stays as it is.

Old app code cannot read the new format: stop the app, migrate, start the new version. The local database is shared with the `todos` repo, so check that `drizzle.__drizzle_migrations` holds only the baseline before migrating.

### Search sync

`updated_at` is still the transaction's start time, so the 60 s overlap stays. The collector's `utc()` conversion goes: it compares with `since.toISOString()`.

### `TZ=UTC` guard

`layers/platform/server/plugins/timezone.ts` stays, with a new reason: dates rendered on the server and log times use the process zone, and replicas must agree. The comment in `vitest.config.ts` changes too.

### Drizzle 1.0 (#31)

`customType` stays, and a type without a `codec` passes values through as today. Migration folders are converted by `drizzle-kit up`. Nothing here makes #31 harder.

## 2. Permissions

`shared/app.permissions.ts` (new, beside `app.contract.ts`) lists them all:

```ts
export const PERMISSIONS = {
  ...NOTIFICATION_PERMISSIONS,
  CONTACT_READ: 'contact.read',
  CONTACT_CREATE: 'contact.create',
  CONTACT_UPDATE: 'contact.update',
  CONTACT_DELETE: 'contact.delete',
  CONTACT_EXPORT: 'contact.export',
  FILE_READ: 'file.read',
  FILE_CREATE: 'file.create',
} as const
```

- **Notifications:** a layer cannot import from the app, so it keeps `NOTIFICATION_PERMISSIONS` with renamed keys (`NOTIFICATION_READ_OWN`, `NOTIFICATION_UPDATE_READ`, `NOTIFICATION_SEND_TEST`). The app's file spreads it.
- **Callers:** procedures, pages, `app/layouts/dashboard.vue` and `shared/realtime/topics.ts` use `PERMISSIONS.X`. `requirePermissions`, `useCan` and `hasAnyPermission` still take `string`, so the platform does not change. Using the constants is a convention in the rules, not enforced.
- **Stored values do not change,** so roles need no migration.
- **Roles in SQL:** `test/integration/migrations.integration.test.ts` also loads `server/db/seed/dev.sql` into its scratch database and asserts that every value in `role.permissions` is in `PERMISSIONS` or is `ALL_PERMISSIONS`. The scratch database keeps other local roles out of the check.
- **Wrong constant:** the compiler cannot catch `CONTACT_READ` on the delete endpoint. Add a 403 case with `test-viewer` (who holds only `contact.read`) to the update-contact and delete-contact e2e tests.

## 3. Uuids

One file per entity, importing only zod:

```ts
// server/features/contacts/contact.uuid.ts
export const ContactUuid = z.uuid().brand<'ContactUuid'>()
export type ContactUuid = z.output<typeof ContactUuid>
```

It is not in `contact.schemas.ts`, because that file imports `#shared`, which the CLI bundle of job contracts cannot resolve.

| Brand | File |
|---|---|
| `ContactUuid`, `FileUuid`, `ExportUuid` | `server/features/<feature>/<entity>.uuid.ts` |
| `NotificationUuid` | `layers/notifications/shared/notification.uuid.ts` |
| `UserUuid` | `layers/platform/shared/user.uuid.ts`, because `AuthUser.uuid` is the platform's |

Not branded: roles, inbound events, the event log's own `uuid` and `subjectId` (it holds any entity's id).

- **Schemas and contracts:** `z.uuid()` becomes the entity's brand.
- **Tables:** `uuid().$type<ContactUuid>()`, foreign keys included (`avatarUuid` is a `FileUuid`). Type-only, no migration.
- **Functions and events:** parameters, return types and event contents use the brand. `EmitOptions.userUuid` becomes `UserUuid`.
- **Jobs:** the payload schema uses the brand, so handlers receive typed ids.
- **Raw SQL:** name the brand in the row type, as in `pool.query<{ uuid: UserUuid }>`.
- **Search:** `TypesenseContact.id` is a `ContactUuid`.
- **Export file:** it reuses the export's uuid. That becomes an explicit `FileUuid.parse(data.exportUuid)`.
- **Tests:** ids returned by the code are already branded. A made-up one is `ContactUuid.parse(randomUUID())`. E2e tests keep plain strings.
- **ESLint:** `clientSafeImports` in `eslint.config.mjs` also allows relative `*.uuid` imports, and the rule covers `**/*.uuid.ts`.

**Verified with zod 4.6.7 and oRPC 1.16.2:** the OpenAPI output is identical with and without the brand; client input accepts a plain string, so route params need no change; client output is branded and still fits a `string` parameter.

**Not caught:** a wrong id sent by the client, a wrong id in `enqueue(...)` (it takes the schema's input type), and a join on the wrong column.

## Documentation

| File | Change |
|---|---|
| `.claude/rules/db/migrations.md` | Timestamp section: `...timestamps`, `timestamptzColumn`; warn about `USING` when a type changes |
| `.claude/rules/server/repository.md` | Replace "Write timestamps as UTC wall time" with "Leave timestamps to the table"; branded parameters |
| `.claude/rules/server/procedure.md` | `PERMISSIONS.X`, `app.permissions.ts`; brands in contracts; allowed imports |
| `.claude/rules/server/events.md`, `use-case.md` | Branded ids in the examples |
| `.claude/rules/server/search.md` | `updated_at` comes from `$onUpdate`; the overlap reason stays |
| `.claude/rules/app/pages-components.md` | `useCan(PERMISSIONS.CONTACT_CREATE)` |
| `.claude/rules/comments.md` | Its RIGHT example quotes `utc-now.ts`; use another real comment |
| `.claude/CLAUDE.md` (`AGENTS.md`) | Layout: `app.permissions.ts`, `<entity>.uuid.ts` |
| Skill `full-stack-feature` | Step 1: `<entity>.uuid.ts`. Step 2: `...timestamps`, `$type`. Step 3: drop `utcNow`. Step 6: add to `app.permissions.ts`. Step 7: branded event content |

Quests change only where they would now be wrong; #27 does the rest.

| Quest | Change |
|---|---|
| 01 table | Spread `...timestamps`; create `todo.uuid.ts` and use `$type`; drop the hint about `now()` defaults |
| 02 contract | Use `TodoUuid` in the schemas |
| 03 repository | Drop "writes stamp UTC time explicitly" and the `utcNow` hint; take `TodoUuid`. New hint: why does `updated_at` change when your update doesn't set it? |
| 05 permissions | Add `TODO_*` to `shared/app.permissions.ts`, then grant them to roles |
| 06 events | Content is `{ todoUuid: TodoUuid }` |
| 07 frontend | `useCan(PERMISSIONS.TODO_CREATE)` |

## Order of work

One PR, one commit or more per step, each passing `pnpm lint`, `pnpm typecheck` and `pnpm test:unit`:

1. Permissions: touches no data.
2. Timestamps and the migration.
3. Uuids: last, because it touches the most files, including the tables and repositories step 2 simplifies.

Each step updates its own rules, skill steps and quests.

## Verification

- The two existing Cairo-session tests (insert and update) stay and must pass without `utcNow`.
- The `parseTimestamptz` unit test moves to the platform with the function; the `utcTimestamp` one is deleted.
- A `// @ts-expect-error` line in a unit test proves that a swapped uuid does not compile; `pnpm typecheck` fails if it ever does.
- By hand, recorded in the PR: apply the baseline to a scratch database, insert a contact, run the new migration in a Cairo session and check that the moment is unchanged.
- `/api/spec.json` is identical before and after.
- `pnpm db:generate` reports no changes after the migration.
- Integration, e2e and full-stack suites run in the PR's CI, not locally.

## Keep in mind: users in other time zones

`timestamptz` stores a moment, not a zone. The API sends it in UTC and each client formats it for its user. Two cases need more than that:

- **Server rendering:** the server doesn't know the visitor's zone, so a time formatted there can differ from the browser's. Use `<NuxtTime>` or format after hydration.
- **Future local times** ("09:00 in Cairo", such as a reminder): store the zone name (`Africa/Cairo`) too, since clock-change rules can change. A date without a time, such as a birth date, stays a `date`.

## Calls made while writing

- A separate `<entity>.uuid.ts` instead of the schemas file.
- An `as const` object instead of a `const enum`.
- The role check runs on the scratch database, not the shared one.
- The `TZ=UTC` guard stays.
