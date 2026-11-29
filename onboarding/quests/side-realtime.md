---
title: Realtime updates across 2 web replicas
track: side
---

## Goal
Push a todo change to every open browser tab without a reload. The server sends Server-Sent Events from a hub. The change is published with `pg_notify` inside the transaction, so listeners see it on commit only. A user's tab may be connected to one replica while the change is handled by another, so the notification must cross processes. That is why the full-stack suite runs two web replicas behind a proxy.

## Look at
- `layers/platform/server/lib/realtime/publish.ts`
- `layers/platform/server/lib/realtime/hub.ts`
- `layers/platform/server/lib/realtime/listener.ts`
- `test/fullstack/webhook-realtime.spec.ts`
- `layers/notifications/server/use-cases/send-app-notification/send-app-notification.subscriber.ts`

## Hints
- Messages carry ids, not rows; the client refetches or invalidates a query. Choose a topic and decide who may subscribe; `GET /api/realtime` refuses anonymous visitors.
- `test/fullstack/webhook-realtime.spec.ts` drives a single base URL, the proxy. It shows the browser-side flow behind the proxy; the two replicas come from the compose app profile, so a two-replica test is yours to write.
- A test against one process can pass while two replicas fail. Reason through where the in-memory hub lives.
- Start the stack with `PROXY_PORT=3300 docker compose --profile app up -d --build` (copy `.env.docker.example` to `.env.docker` first).

## Done when
- [ ] A subscriber publishes a todo topic message in the emitting transaction.
- [ ] The client listens and updates the todo list without a reload.
- [ ] A test you wrote reads the SSE stream, changes a todo through another connection and sees the event. Run it with `pnpm test:e2e`, using `test/support/sse.ts`.
- [ ] A full-stack test you wrote does the same across two tabs and replicas. Run it with `pnpm test:fullstack` against the app profile.

## Further reading
- [MDN: using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [PostgreSQL: NOTIFY](https://www.postgresql.org/docs/current/sql-notify.html)
