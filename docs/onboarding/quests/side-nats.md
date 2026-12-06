---
title: NATS events out and in
track: side
---

## Goal
Publish `todo.created`, `todo.updated` and `todo.deleted` to NATS JetStream for other systems, and consume partner events from the same broker into your inbox. Outgoing events go through an outbox job enqueued in the emitting transaction, so the publish happens only if the change committed. Incoming messages are acknowledged after the database commit, so a crash redelivers instead of losing the event.

## Look at
- `layers/platform/server/lib/outbound/publisher.ts`
- `layers/platform/server/lib/outbound/outbound-publish.job.ts`
- `server/features/contacts/use-cases/publish-contact-events/publish-contact-events.subscriber.ts`
- `layers/platform/server/lib/inbound/jetstream.ts`
- `server/plugins/inbound-consumer.ts`

## Hints
- Subjects follow a pattern with environment, entity, id and action. Pick yours and keep the payload to ids.
- The consumer runs only in the consumer role, as its own process. Find how the role is chosen.
- Decide which errors are permanent (do not redeliver) and which are retried.
- The streams are created in two places. `migrate` creates the outbound stream (`outboundStreamsStep` in `server/cli.ts`). The consumer creates the inbound stream and its durable consumer at startup (`ensureStreamAndConsumer` in `layers/platform/server/lib/inbound/jetstream.ts`, stream declared in `server/plugins/inbound-consumer.ts`).

## Done when
- [ ] A subscriber enqueues an outbound job for each todo event inside the transaction.
- [ ] A test you wrote creates a todo and reads the published message back from JetStream by subject. Run it with `pnpm test:integration`.
- [ ] A second test you wrote publishes an inbound partner event to the broker and shows it arrives once in the inbox, with the consumer process running. Run it with `pnpm test:e2e`.
- [ ] You can explain why the consumer acks after the commit.

## Further reading
- [NATS: JetStream](https://docs.nats.io/concepts/jetstream)
- [NATS: subjects](https://docs.nats.io/concepts/subjects)
