import type { Client } from 'typesense'
import type { SqlExecutor } from '../sql'
import type { CollectionDefinition, Collector } from './collection'
import { ensureCollection, importInto } from './reindex'

/**
 * The first run imports everything; later runs import rows changed since
 * the last sync and delete removed ones. `last_synced_at` is taken before reading, so a row changed
 * during the run is picked up again next time (at-least-once, upserts are idempotent).
 *
 * Incremental runs read from `last_synced_at - overlapMs`: a row's `updated_at` is its transaction's start
 * (`now()`), so a write that started before the previous sync and committed after it carries a timestamp that
 * sync already passed. The overlap also absorbs clock skew between the app and the database.
 * A write transaction longer than the overlap can still be missed until the next reindex.
 */
export const DEFAULT_SYNC_OVERLAP_MS = 60_000

export async function syncCollection<TDoc extends { id: string }>(deps: { client: Client, db: SqlExecutor, collection: CollectionDefinition<TDoc>, collector: Collector<TDoc>, now?: () => Date, overlapMs?: number }): Promise<'full' | 'incremental'> {
  const startedAt = (deps.now ?? (() => new Date()))()
  const { rows } = await deps.db.executeSql('SELECT last_synced_at FROM typesense_sync WHERE collection = $1', [deps.collection.name])
  // pg returns a Date, a Drizzle-backed executor the raw string (Drizzle disables pg's timestamp parsing).
  const raw: Date | string | undefined = rows[0]?.last_synced_at
  const lastSyncedAt = raw === undefined ? null : new Date(raw)

  await ensureCollection(deps.client, deps.collection)

  if (lastSyncedAt === null) {
    await importInto(deps.client, deps.collection.name, deps.collector.fetchAll())
  }
  else {
    const since = new Date(lastSyncedAt.getTime() - (deps.overlapMs ?? DEFAULT_SYNC_OVERLAP_MS))
    await importInto(deps.client, deps.collection.name, deps.collector.fetchChanged(since))
    for await (const ids of deps.collector.fetchRemovedIds(since)) {
      if (ids.length > 0) {
        await deps.client.collections(deps.collection.name).documents().delete({ filter_by: `id:[${ids.map(id => `\`${id}\``).join(',')}]` })
      }
    }
  }

  await deps.db.executeSql(
    'INSERT INTO typesense_sync (collection, last_synced_at) VALUES ($1, $2) ON CONFLICT (collection) DO UPDATE SET last_synced_at = EXCLUDED.last_synced_at',
    [deps.collection.name, startedAt],
  )

  return lastSyncedAt === null ? 'full' : 'incremental'
}
