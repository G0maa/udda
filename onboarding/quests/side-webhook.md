---
title: Inbound webhook that creates todos
track: side
---

## Goal
Accept a signed webhook from a partner and turn it into todos. The handler verifies the signature over the raw body, writes the event to an inbox table and enqueues a job in one transaction, then answers 200, duplicates included, so the partner stops retrying. A job does the real work later. This makes delivery at-least-once safe: the inbox deduplicates by event id, and the job is idempotent.

## Look at
- `server/api/webhooks/partner.post.ts`
- `server/features/inbound/use-cases/receive-inbound-event/`
- `server/features/inbound/use-cases/process-inbound-event/`
- `layers/platform/server/lib/inbound/signature.ts`
- `layers/platform/server/lib/inbound/inbox.ts`

## Hints
- Verify against the raw body, before any JSON parsing. Think about why a parsed and re-serialised body would not match.
- Choose an event type such as `partner.todo.created` and decide what a replay of the same event id does.
- Return an error for a bad signature and a 200 for a duplicate. Check that your answer matches the code.
- The webhook secret comes from runtime config. Find where the test secret is set.

## Done when
- [ ] A handler verifies the signature and stores the event through the inbox.
- [ ] A processing use case creates a todo from the event inside a job.
- [ ] A test you wrote sends one signed event twice and shows exactly one todo, then sends a bad signature and shows a refusal. Run it with `pnpm test:e2e` (it starts the worker).
- [ ] The test signs requests with `signWebhook`, as `test/e2e/inbound.e2e.test.ts` does.

## Further reading
- [GitHub: validating webhook deliveries](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries)
- [pg-boss](https://pgboss.io/)
