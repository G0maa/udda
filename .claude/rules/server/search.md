---
paths:
  - 'server/features/**/search/**/*.ts'
  - 'layers/platform/server/lib/search/**/*.ts'
  - 'server/features/**/view-*-index/**/*.ts'
---

# Search (Typesense)

List endpoints read Typesense; detail, update and delete read Postgres. Postgres stays the
source of truth and Typesense follows it through a sync job.

The sync and rebuild jobs are generic and live in the `search` feature
(`server/features/search/use-cases/sync-search-collection/`, `…/rebuild-search-collection/`). What
is specific to an entity (collection, collector) stays in the owning feature's `search/` folder.

## One collection definition and one collector per entity

```ts
// RIGHT — server/features/contacts/search/contact.collection.ts
export const contactCollection = defineCollection<TypesenseContact>({
  name: CONTACTS_COLLECTION,
  fields: [
    { name: 'isActive', type: 'bool', optional: true },
    { name: 'name', type: 'string', sort: true, infix: true },
    // …
  ],
})
```

The collector (`contact.collector.ts`) streams rows changed since a timestamp and the ids removed
since then, and maps a row to a document (`toTypesenseContact`). Register the pair in
`server/features/search/search-collections.ts` (`searchRegistration`), which the sync and rebuild
handlers look up by collection name; an unknown name throws so the job dead-letters.

```ts
// WRONG — the collection is hard-wired into the generic search job
import { contactCollection } from '../../../contacts/search/contact.collection'

// RIGHT — server/features/search/search-collections.ts
contacts: () => ({ collection: contactCollection, collector: contactCollector(useDrizzle()) }),
```

## Writes trigger a sync through the entity event, never a direct call

```ts
// WRONG — in a use case; lost on rollback, double on retry, slow inside the transaction
await useSearchClient().collections('contacts').documents().upsert(document)

// RIGHT — a subscriber enqueues the singleton sync job on the emitting transaction
await enqueue(searchSyncJob, { collection: CONTACTS_COLLECTION }, { db: tx, startAfter: SEARCH_SYNC_DELAY_SECONDS })
```

## The list is eventually consistent

A change shows up in the list about 3 s after its commit (2 s delay + the sync). UIs and tests
must tolerate that: tests poll the list, mutations invalidate and refetch.

## Keep the sync overlap

Incremental sync reads rows with `updated_at >= lastSyncedAt - 60 s`
(`layers/platform/server/lib/search/sync.ts`, `DEFAULT_SYNC_OVERLAP_MS`). Why: `updated_at`
comes from `$onUpdate` as `now()`, the transaction's **start** time; a transaction that started before a sync
and committed after it would otherwise be skipped forever (`server/features/contacts/search/tests/contact.sync.integration.test.ts`).

## Reindex = new collection + alias swap

`search.rebuild` imports everything into `contacts_<timestamp>`, swaps the `contacts` alias and
drops the old collection. Queries always use the alias name. While a reindex runs, the sync job
skips (`sync-search-collection.guard.ts`); its nightly run is `rebuild-search-collection.cron.ts`.

## Integration tests use their own collection name

`test_contacts_<random>` with cleanup in `afterAll`, so a test never touches the dev stack's index.
