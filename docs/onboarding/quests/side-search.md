---
title: Typesense search and the reindex cron
track: side
---

## Goal
Make todos searchable with Typesense. List endpoints read the search index, while detail, update and delete read Postgres, which stays the source of truth. A sync job follows the database, and a periodic reindex repairs any drift. The reindex runs as a container that calls `cli enqueue`, so a Kubernetes CronJob can run it; the compose `cron` profile stands in for that locally.

## Look at
- `server/features/contacts/search/contact.collection.ts`
- `server/features/contacts/search/contact.collector.ts`
- `server/features/search/search-collections.ts`
- `.claude/rules/server/search.md`
- `server/cli.ts`

## Hints
- You need a collection definition, a collector that maps a row to a document and reports removed ids, and the registration of the pair.
- Sync is triggered from your todo events. Check where the contacts subscriber enqueues, and why it passes the transaction and a delay (`server/features/contacts/search/tests/contact.sync.integration.test.ts` reproduces the race).
- `migrate` creates the Typesense collections from `searchCollectionsStep([...])` in `server/cli.ts`. Add your collection there, or it will not exist after `migrate`.
- Find what `docker compose --profile cron run --rm cron-search-rebuild` runs (see `docker-compose.yaml`). The reindex job takes a `{"collection": ...}` payload; add the same service for todos. The cron itself is a `.cron.ts` file beside the job (`server/features/search/use-cases/rebuild-search-collection/rebuild-search-collection.cron.ts`): add one for todos as well as the compose `cron-*` service; the harness test (`pnpm test:unit`) fails when the two do not match.

## Done when
- [ ] A todo collection and collector exist and are registered.
- [ ] Creating, updating and deleting a todo ends up in the index through the sync job.
- [ ] The list procedure reads from Typesense; get, update and delete still read Postgres.
- [ ] A test you wrote creates todos, runs sync and reindex against a collection of its own (random name, deleted afterwards), and finds them by a search term. Run it with `pnpm test:integration`.
- [ ] A compose service next to `cron-search-rebuild` enqueues the todo reindex.

## Further reading
- [Typesense: collections](https://typesense.org/docs/latest/api/collections.html)
- [Typesense: search](https://typesense.org/docs/latest/api/search.html)
- [Kubernetes: CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/)
