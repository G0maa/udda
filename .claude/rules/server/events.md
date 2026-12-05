---
paths:
  - 'server/features/**/*.events.ts'
  - 'server/events/**/*.ts'
  - 'server/features/**/*.subscriber.ts'
  - 'server/features/inbound/**/*.ts'
  - 'server/api/webhooks/**/*.ts'
  - 'layers/*/server/events.ts'
  - 'layers/*/server/subscribers.ts'
  - 'layers/*/server/**/*.subscriber.ts'
---

# Domain events, subscribers and integrations

A use case emits a domain event inside its transaction; subscribers react inside the **same**
transaction. That is the outbox: everything a change causes commits or rolls back with it.

## Define events with ids, not rows

```ts
// RIGHT — server/features/contacts/contact.events.ts
export interface ContactEventContent { contactUuid: string }
export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, 'contact')
```

Why: the content is stored with jobs and published to other services; ids stay valid and small,
and a consumer reads the current row when it runs. Bump the version when the content changes.

## Subscribers only enqueue, notify or write outbox rows

```ts
// WRONG — a network call inside the emitting transaction; a rollback can't undo it
events.on(contactCreated, async ({ contactUuid }) => {
  await useSearchClient().collections('contacts').documents().upsert(await loadDocument(contactUuid))
})

// RIGHT — server/events/subscribers.ts
events.on(event, async (_content, { tx }) => {
  await enqueue(searchSyncJob, { collection: CONTACTS_COLLECTION }, { db: tx, startAfter: SEARCH_SYNC_DELAY_SECONDS })
})
```

Why: a job enqueued on `tx` exists only if the change commits, and the worker retries it.
Register app subscribers in `registerSubscribers()`; a layer registers its own.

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
seen twice is handled once. A new partner event type is a branch in that use case calling an
existing `…InTx` use case, never a new endpoint.
