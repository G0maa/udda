---
title: Due-date reminders through notifications
track: side
---

## Goal
Notify a user when a todo's due date arrives. A schedule outside the app, a CronJob running `cli enqueue`, starts a job. The job finds the todos that are due, and each one produces an in-app notification through the notifications layer. Keeping the schedule outside the app means replicas, workers and consumers carry no timers, and a missed run is visible in the cluster.

## Look at
- `layers/notifications/server/notifications.jobs.ts`
- `layers/notifications/server/notifications.subscribers.ts`
- `layers/notifications/server/use-cases/create-user-notifications/`
- `server/cli.ts`
- `.claude/rules/server/jobs.md`

## Hints
- Add a nullable due date to todos, and a column or table that remembers a reminder was sent. Without it a second cron run notifies twice.
- Use a `singletonKey` so overlapping runs collapse.
- The notifications layer exposes events and a job; read how the app plugs into it before calling anything directly.
- Compare an external cron with pg-boss's own scheduling and note why this repo chose the first.

## Done when
- [ ] A migration adds the due date and the reminder marker.
- [ ] A job contract and handler find due todos and create notifications through the layer.
- [ ] A test you wrote runs the job twice against due and not-due todos and shows one notification per due todo. Run it with `pnpm test:integration`.
- [ ] A compose service in the `cron` profile enqueues the job, like `cron-search-rebuild`.

## Further reading
- [pg-boss](https://pgboss.io/)
- [Kubernetes: CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/)
