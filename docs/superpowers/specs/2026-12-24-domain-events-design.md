# Domain events

Issue #42 (from #3). Status: approved on 2026-12-24. Builds on `2026-12-24-contact-writes-design.md` (#41).

## Intent

Emitting an event takes more typing than it needs: every call converts the transaction and repeats an id that is already in the content. It also relies on memory: a forgotten actor or subject is logged as `null`, and nothing stops a caller from emitting outside a transaction. Contacts is the reference feature, so every new feature copies this. Make the call short, and let the compiler catch the mistakes.

## Goals

- An emit names the transaction, the event, its content and the actor, and nothing else.
- Emitting on the plain database, or without an actor, does not compile.
- Each event name and each subject type is written once in code.
- A feature layer defines its events in its own files.

## Non-goals

- Any change to event names, subject types, versions, `domain_event_log` rows, NATS messages or realtime messages. No migration.
- `enqueue` and `publish`: they still take a `SqlExecutor`, so `toSqlExecutor` stays for `request-contact-export`, `receive-inbound-event` and the search sync.
- Notification types and partner event types. `partner.contact.created` is both, but neither is a domain event.
- Replacing `toSqlExecutor` with pg-boss's own `fromDrizzle`.
- Reordering the `full-stack-feature` skill (#37).

## The issue against `main` at 2ca8ab7

| Checkbox | Status |
|---|---|
| Names are repeated literals | Half true. Each event name is written once, in its definition, and code that needs it reads `exportSucceeded.type`. Only the subject type repeats. Tests do repeat the names, on purpose (see Tests) |
| Emitting is too long | True at all 10 calls |
| Docs | True for `events.md` and `use-case.md`. Quest 08 and the skill never show the call, so they change little |

The issue missed:

- `createNotification` accepts the plain database. No caller passes it, but if one did, the notification, its event and its job would commit separately.
- `subjectId` and `userUuid` are optional, so forgetting one logs `null` silently.

## Approaches

**Where names live**

- **The definition is the constant (picked).** `contactCreated` is already a checked name for `contact.created`, and it carries the version and the content type. The subject is declared once per entity.
- A central list, as `shared/app.permissions.ts` is for permissions. It shows every name in one place, but permissions have no definition object and events do. Each event would get a second name, and each new event would touch a shared file.

**The emit signature**

- **`emit(tx, event, content, actorUuid)`, where the bus converts the transaction (picked).** The order matches `createContact(db, input, actorUuid)`. The bus now needs Drizzle, an optional peer of the platform. Both users of the bus have it, and no other platform code imports the bus.
- Keep the options object and drop only `subjectId`. `toSqlExecutor(tx)` stays at every call.
- An ambient transaction (`AsyncLocalStorage`). The shortest call, but it hides the transaction, against the rule that the database is passed in.

**Names in tests**

- **Literals (picked).** See Tests.
- Constants. A renamed event would still pass its tests.

## Design

### Definitions

`layers/platform/server/lib/events/bus.ts`:

```ts
/** What an event is about: stored as `subject_type` and `subject_id`. */
export interface EventSubject<TContent extends object> {
  readonly type: string
  readonly id: (content: TContent) => string
}

export function defineDomainEvent<TContent extends object>(type: string, version: number, subject: EventSubject<TContent>): DomainEventDefinition<TContent>
```

`subject` is required and replaces `subjectType`. The `content` type carrier on `DomainEventDefinition` stays: with it in place, `emit` rejects fields that the event doesn't declare.

`contact.events.ts`; exports and files follow the same form:

```ts
const subject = { type: 'contact', id: (content: ContactEventContent) => content.contactUuid }

export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, subject)
```

The two notification events hold the id under different names (`uuid` and `notificationUuid`), and stored content must not change. They share a `SUBJECT_TYPE` constant, and each gives its own `id`.

### Emit

```ts
await events.emit(tx, contactUpdated, { contactUuid: uuid }, actorUuid)
```

- `actorUuid` is `UserUuid | null` and required. `null` means a system or partner change.
- `tx` is a `DrizzleTransaction`, a new type in `layers/platform/server/lib/drizzle.ts`: `DrizzleExecuteTarget` plus `rollback(): never`, which a Drizzle transaction has and the database lacks.
- The bus calls `toSqlExecutor(tx)` once. Subscribers still receive `{ tx }` as a `SqlExecutor`, so no subscriber changes.
- `EmitOptions` is deleted.

### Notifications layer

`notifications.config.ts` exports `NotificationsTx`, the transaction type of `NotificationsDb`. `createNotification` takes it instead of `NotificationsExecutor`. Its callers already pass a transaction.

### Tests

Tests keep event names and subject types as literals. Each one checks a stored or published value, or is sample data in the platform's own tests, which can't import the app. `server/jobs/tests/jobs.unit.test.ts` does the same for job names.

`bus.unit.test.ts` moves to the new signature:

- Its fake transaction renders Drizzle's SQL with `PgDialect`.
- "The same tx" is proven by running a statement through the subscriber's `tx` and finding it on the fake transaction.
- An uncalled function with `@ts-expect-error` pins that the plain database is rejected. `pnpm typecheck` covers test files.

### Docs

| File | Change |
|---|---|
| `events.md` | The definition example shows `subject`. One added sentence: use `contactCreated.type` in code, and keep the literal in a test, so a rename fails it |
| `use-case.md` | The write example uses the new call. "Emit the domain event inside that transaction" says to pass `tx` and the actor (`null` for system changes). It must stay within 120 lines |
| `full-stack-feature` skill | Step 7 says each event names its subject |
| Quest 08 | The first "Done when" item says the three events share one subject; the second says each use case passes the acting user |

## Behaviour changes

None for API clients, partners, stored rows or subscribers.

## Verification

Tried in a scratch clone:

- Typecheck, lint and all 163 unit tests pass.
- The 22 integration tests of the notifications layer, the contact use cases, the failed export and the inbound use cases pass.
- All nine events log the same type, version, subject type and subject id as on `main`.
- These do not compile: emitting on the plain database, a missing actor, a contact id as the actor, another entity's id in the content, an undeclared content field, and a subject that reads a field the content lacks.

Not tried: the doc changes and the `@ts-expect-error` case in `bus.unit.test.ts`. The e2e and full-stack suites run in CI on the PR.
