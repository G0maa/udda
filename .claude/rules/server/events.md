---
paths:
  - 'server/features/**/*.events.ts'
  - 'server/events/**/*.ts'
  - 'server/features/**/*.subscriber.ts'
  - 'server/features/**/*.registry.ts'
  - 'server/features/inbound/**/*.ts'
  - 'server/api/webhooks/**/*.ts'
  - 'layers/*/server/*.events.ts'
  - 'layers/*/server/*.registry.ts'
  - 'layers/*/server/**/*.subscriber.ts'
---

# Domain events, subscribers and integrations

Subscribers are slices too: `use-cases/<action>/<action>.subscriber.ts` exports a
`register…Subscriber()` function, and the feature's `<feature>.registry.ts` exports
`register<Entity>Subscribers()`, which calls them all.

A use case emits a domain event inside its transaction; subscribers react inside the **same**
transaction. That is the outbox: everything a change causes commits or rolls back with it.

## Define events with ids, not rows

```ts
// RIGHT — server/features/contacts/contact.events.ts
export interface ContactEventContent { contactUuid: ContactUuid }
const subject = { type: 'contact', id: (content: ContactEventContent) => content.contactUuid }
export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, subject)
```

Why: a branded id can't be filled with another entity's. The content is stored with jobs and published to other services; ids stay valid and small,
and a consumer reads the current row when it runs. Bump the version when the content changes.
In code, read the name from `contactCreated.type`; in a test, write the literal, so a rename fails it.

## Subscribers only enqueue, notify or write outbox rows

```ts
// WRONG — a network call inside the emitting transaction; a rollback can't undo it
events.on(contactCreated, async ({ contactUuid }) => {
  await useSearchClient().collections('contacts').documents().upsert(await loadDocument(contactUuid))
})

// RIGHT — server/features/contacts/use-cases/sync-contact-search/sync-contact-search.subscriber.ts
events.on(event, async (_content, { tx }) => {
  await enqueue(searchSyncJob, { collection: CONTACTS_COLLECTION }, { db: tx, startAfter: SEARCH_SYNC_DELAY_SECONDS })
})
```

Why: a job enqueued on `tx` exists only if the change commits, and the worker retries it.

## Register through the feature's list

```ts
// WRONG — server/events/app.subscribers.ts reaching into slices
registerSyncContactSearchSubscriber()

// RIGHT — server/features/contacts/contacts.registry.ts, called once from server/events/app.subscribers.ts
export function registerContactSubscribers(): void {
  registerSyncContactSearchSubscriber()
  registerPublishContactEventsSubscriber()
}
```

Why: `server/events/app.subscribers.ts` lists features only (`registerContactSubscribers()`,
`registerExportSubscribers()`), so a subscriber is never registered twice or forgotten. A layer
registers its own.

## Realtime pings go through the transaction too

```ts
// RIGHT — server/features/exports/use-cases/notify-export/notify-export.subscriber.ts
await publish(tx, realtimeTopics.exportFinished(content.requestedByUserUuid), integrationEvent(exportSucceeded.type, exportSucceeded.version, { … }))
```

Why: `publish` is a Postgres `NOTIFY`, delivered only at commit, so browsers never hear about a
change that rolled back. Topics live in `shared/realtime/topics.ts`.

## Events to other services: the `outbound.publish` job

Never publish to NATS from a use case or subscriber. Enqueue `outboundPublishJob` on `tx` with a
CloudEvent whose `id` is fixed at enqueue time (`publish-contact-events.subscriber.ts`). The worker
publishes with `Nats-Msg-Id` = that id, so a retry is dropped by JetStream's duplicate window
(2 minutes, set on the stream). A retry after the window publishes twice: consumers must be
idempotent on the CloudEvent id.

## Events from other services: one inbox

Signed webhooks (`server/api/webhooks/`) and the NATS consumer (`server/plugins/inbound-consumer.ts`)
both store the event in the inbox and process it through `process-inbound-event`, so a delivery
seen twice is handled once. A new partner event type is a branch in that use case that does its own
writes on the inbox transaction, never a new endpoint.
