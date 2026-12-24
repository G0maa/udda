---
title: In-process domain events and a subscriber
track: core
order: 8
depends: [7]
---

## Goal
Emit `todo.created`, `todo.updated` and `todo.deleted` from your use cases and react to one of them with a subscriber. Events are emitted inside the use case's transaction, and subscribers run in that same transaction. Whatever a change causes (a job, a notification, an outbox row) then commits or rolls back with the change itself. Events carry ids, not rows. Your create, update and delete use cases are finished, so notice how little of each has to change.

## Look at
- `server/features/contacts/contact.events.ts`
- `server/features/contacts/contacts.registry.ts`
- `server/features/contacts/use-cases/sync-contact-search/sync-contact-search.subscriber.ts`
- `server/events/app.subscribers.ts`
- `server/features/contacts/use-cases/create-contact/create-contact.use-case.ts`
- `.claude/rules/server/events.md`
- `.claude/rules/server/use-case.md`

## Hints
- Pick a subscriber that is cheap and safe in a transaction: enqueue a job, or write a row. A network call there can't be undone by a rollback.
- Think about what happens to the event when the use case throws after emitting. Then check that your answer is what the code does.
- Version the event from the start. The content is stored and may be read later, so a changed shape needs a new version.
- Subscribers are registered once per process; find where `registerSubscribers` is called and what that means for a new file.
- Every emitted event is also stored in `domain_event_log`. Your earlier e2e tests now leave rows there, so extend their cleanup.

## Done when
- [ ] `server/features/<feature>/<entity>.events.ts` defines the three events with `defineDomainEvent`, content `{ todoUuid: TodoUuid }` and one shared subject.
- [ ] Each use case emits its event inside its transaction and passes the acting user.
- [ ] At least one subscriber reacts: a `.subscriber.ts` slice registered from `<feature>.registry.ts`, which `server/events/app.subscribers.ts` calls.
- [ ] A test you wrote shows the event handler's effect is rolled back with a failing transaction, or exists after a successful one. Run it with `pnpm test:integration`.

## Further reading
- [Drizzle: transactions](https://orm.drizzle.team/docs/transactions)
- [Nitro: plugins](https://nitro.build/docs/plugins)
