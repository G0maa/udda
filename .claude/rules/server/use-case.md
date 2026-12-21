---
paths:
  - 'server/features/**/use-cases/**/*.ts'
  - 'layers/*/server/use-cases/**/*.ts'
---

# Use cases

The application layer, organised as vertical slices: one folder per action,
`use-cases/<verb>-<entity>/` (`create-contact`, `view-contact-index`, `mark-notification-as-read`).
The file suffix names the trigger and the layer; one action can have several triggers:

| File | Holds |
|---|---|
| `<action>.contract.ts` | the oRPC contract of the operation (see `procedure.md`) |
| `<action>.procedure.ts` | the oRPC procedure (see `procedure.md`) |
| `<action>.use-case.ts` | the function the triggers call |
| `<action>.repository.ts` | queries only this action uses |
| `<action>.job.ts` + `.job-handler.ts` | job contract and handler (see `jobs.md`) |
| `<action>.cron.ts` | the schedule of a job |
| `<action>.subscriber.ts` | a domain-event subscriber (see `events.md`) |
| `tests/` | unit and integration tests of the slice |

Procedures, job handlers, subscribers and the inbox call use cases; use cases call repositories
and emit events.

## Slices never import each other; shared code goes to the feature root

```ts
// WRONG — server/features/contacts/contact.repository.ts: a query with one caller grows the shared file
export async function updateContactRow(db: DrizzleExecutor, uuid: string, values: ContactValues & { isActive: boolean }) { … }

// RIGHT — server/features/contacts/use-cases/update-contact/update-contact.repository.ts
import { alive, type ContactValues } from '../../contact.repository'
export async function updateContactRow(db: DrizzleExecutor, uuid: string, values: ContactValues & { isActive: boolean }): Promise<boolean> { … }
```

Why: a slice is deleted or rewritten as one folder. Code that two slices need (`alive`,
`insertContact`, mappers, errors, events) lives at the feature root, and a feature imports another
feature's root files only. Named exceptions: `inbound/` imports `createContactInTx` from
`contacts/use-cases/create-contact/create-contact.use-case.ts` (a write another feature runs in its own
transaction stays in its slice as an exported `…InTx`), `contact.router.ts` mounts
`request-contact-export.procedure.ts`, and `contact.contract.ts` imports `request-contact-export.contract.ts`.
A job contract two slices use sits at the root too (`exports/export-contacts.job.ts`: the export slice, its
dead-letter slice and the request use case all import it; `search.jobs.ts` re-exports the search contracts).

## A plain exported function, the database first

```ts
// WRONG — a class needs a container to build it
export class CreateContactUseCase {
  constructor(private readonly db: DrizzleDb) {}
}

// RIGHT — server/features/contacts/use-cases/create-contact/create-contact.use-case.ts
export async function createContact(db: DrizzleDb, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }> {
  return db.transaction(tx => createContactInTx(tx, input, actorUuid))
}
```

Why: there is no DI container. Passing the database in keeps the use case callable from a
procedure (`useDrizzle()`), a job handler and an integration test that brings its own pool.

## A write is one transaction; export `…InTx` when a caller owns it

```ts
// RIGHT — server/features/contacts/use-cases/create-contact/create-contact.use-case.ts, also called by the inbox,
// which processes a partner event and records the inbox row in the same transaction
export async function createContactInTx(tx: DrizzleTx, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }> {
  // … domain checks, insert …
  await events.emit(contactCreated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  return { uuid }
}
```

Why: the event (and every job or realtime ping its subscribers add) commits or rolls back with
the change. Opening a second transaction inside would let an event survive a rolled-back write.

## Emit the domain event inside that transaction

Pass `{ tx: toSqlExecutor(tx), userUuid, subjectId }` to `events.emit`. Never emit after
`db.transaction` returns, and never call Typesense, S3 uploads meant for the subscriber, or NATS
from the use case: subscribers enqueue jobs for those (see `.claude/rules/server/events.md`).

## Check domain rules only

```ts
// WRONG — the contract already validated the shape
if (typeof input.email !== 'string' || !input.email.includes('@')) throw new BadRequestError('email')

// RIGHT — a rule only the database can answer
if (fileUuid !== null && !(await confirmedFileExists(tx, fileUuid))) {
  throw new FileNotFoundError(fileUuid)
}
```

Why: oRPC rejects input that fails the zod schema before the handler runs. A use case checks
what the schema can't: existence, ownership, legal state transitions.

## Return contract types

Return what the contract's `.output` declares (`{ uuid }`, a DTO from a mapper such as
`server/features/contacts/contact.mappers.ts`), never a raw Drizzle row.
