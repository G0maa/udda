---
paths:
  - 'server/features/**/*.repository.ts'
  - 'layers/*/server/**/*.repository.ts'
---

# Repositories

Data access as plain functions over Drizzle. The feature root `<entity>.repository.ts` holds only
what two or more slices share: filters, shared queries, how a column is stored (`toDiscountAmount()`). A query one action uses
sits in that slice (`use-cases/<action>/<action>.repository.ts`). No business rules: use cases decide.

```ts
// WRONG — a single-caller query in the shared file
// server/features/contacts/contact.repository.ts
export async function softDeleteContact(db: DrizzleExecutor, uuid: ContactUuid): Promise<boolean> { … }

// RIGHT — contact.repository.ts keeps alive, toDiscountAmount and insertContact (called by
// create-contact.use-case.ts and the inbox's process-inbound-event.use-case.ts); softDeleteContact lives in
// server/features/contacts/use-cases/delete-contact/delete-contact.repository.ts
```

Why: the root file stays small and a slice can be read, changed or deleted without touching
unrelated callers. When a second slice needs the query, move it to the root.

## Import tables from the schema barrel

```ts
// WRONG — reaching into another feature's table file (exports reads `contact`)
import { contact } from '../contacts/contact.table'

// RIGHT — the barrel drizzle-kit, `useDrizzle` and the CLI already share
import { contact } from '~~/server/db/schema'
```

Why: one import path for every table, and no cross-feature deep imports.

## Take a `DrizzleExecutor` first

```ts
// WRONG — only works outside a transaction
export async function findContact(uuid: ContactUuid) {
  return useDrizzle().select().from(contact).where(eq(contact.uuid, uuid))
}

// RIGHT — server/features/contacts/use-cases/view-contact-detail/view-contact-detail.repository.ts
export async function findContact(db: DrizzleExecutor, uuid: ContactUuid): Promise<typeof contact.$inferSelect | null> {
  const [row] = await db.select().from(contact).where(alive(uuid)).limit(1)
  return row ?? null
}
```

Why: `DrizzleExecutor` accepts the database or a transaction, so the same function serves a read
endpoint and a write use case's transaction.

## Take branded ids, not strings

```ts
// WRONG — any string fits, another entity's uuid included
export async function softDeleteContact(db: DrizzleExecutor, uuid: string): Promise<boolean> { … }

// RIGHT — server/features/contacts/use-cases/delete-contact/delete-contact.repository.ts
export async function softDeleteContact(db: DrizzleExecutor, uuid: ContactUuid): Promise<boolean> { … }
```

Why: with plain strings `deleteContact(db, contact, actor)` compiled with its ids swapped. The brand
is the zod schema in `<entity>.schemas.ts`; tables declare it with `uuid().$type<ContactUuid>()`.

## Filter soft-deleted rows on every read and write

```ts
const alive = (uuid: ContactUuid) => and(eq(contact.uuid, uuid), isNull(contact.deletedAt))
```

Use the predicate in `find…`, `update…` and `softDelete…` alike. Why: an update that skips it
resurrects a deleted contact's data; a find that skips it serves a 200 for a deleted contact.

## Leave timestamps to the table

```ts
// WRONG — `...timestamps` already sets both
await db.update(contact).set({ ...values, updatedAt: sql`now()` }).where(alive(uuid))

// RIGHT — `$onUpdate` sets updated_at; a soft delete sets only deleted_at
await db.update(contact).set(values).where(alive(uuid))
await db.update(contact).set({ deletedAt: sql`now()` }).where(alive(uuid))
```

Why: one place decides how rows are stamped, so no Drizzle write can forget it. A raw SQL `UPDATE`
bypasses `$onUpdate` and must set `updated_at = now()` itself. `now()` is the
transaction's start time, not its commit time (the search sync's overlap exists for this).

## Return `null` or a boolean, never throw "not found"

`find…` returns the row or `null`; a write returns whether a row changed
(`rows.length === 1`). The use case turns that into `ContactNotFoundError`. Why: whether a missing
row is an error depends on the caller (detail: 404; inbox replay: skip).

## Return typed rows

```ts
// WRONG — an alias is a second name for the table's type, and a `Pick` a second list of its columns
export type ContactValues = Pick<typeof contact.$inferInsert, 'firstName' | 'lastName' | …>

// RIGHT — server/features/contacts/contact.repository.ts
export async function insertContact(db: DrizzleExecutor, values: typeof contact.$inferInsert): Promise<ContactUuid> { … }
```

Use `typeof contact.$inferSelect` for a row, `typeof contact.$inferInsert` for an insert and `Partial<…>` of it
for an update. Why: a new column is then in every signature at once.
