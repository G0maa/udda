---
title: CSV export as a job on the worker
track: side
---

## Goal
Export a user's todos to CSV without holding the HTTP request open. The request creates an export row and enqueues a job in the same transaction. The worker process, started with `NUXT_ROLE=worker`, builds the file, uploads it and notifies the user when it is done. Web replicas never do the heavy work, and a worker that dies mid-job leaves a retryable job, not a half-finished export.

## Look at
- `server/features/exports/use-cases/request-contact-export/`
- `server/features/exports/use-cases/export-contacts/`
- `server/features/exports/exports.jobs.ts`
- `server/features/exports/exports.job-handlers.ts`
- `server/jobs/app.jobs.ts`
- `server/jobs/app.job-handlers.ts`
- `.claude/rules/server/jobs.md`

## Hints
- The job contract is pure and imported by the CLI; the handler only delegates to a use case. Check the rule for why.
- Handlers must be idempotent: decide what a second run of the same export does.
- Decide what happens on failure after the last retry. Contacts has a use case for it.
- The job only runs if a worker process is up. Find how the e2e tests start one.

## Done when
- [ ] A request use case creates the export and enqueues the job in its transaction; a procedure exposes it, plus one to view the export.
- [ ] A job contract and handler are registered, and the worker produces a CSV with a download.
- [ ] A test you wrote requests an export and waits for the finished file with the worker process running, and a second asserts a second run is harmless. Run it with `pnpm test:e2e` (stop the compose app services first).
- [ ] The failure path marks the export as failed.

## Further reading
- [pg-boss](https://pgboss.io/)
- [RFC 4180: CSV format](https://www.rfc-editor.org/rfc/rfc4180)
