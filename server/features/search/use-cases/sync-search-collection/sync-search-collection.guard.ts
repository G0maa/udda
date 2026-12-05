/** Seconds a sync waits when a reindex of its collection is running. */
export const SYNC_RETRY_DURING_REINDEX_SECONDS = 10

/**
 * A sync during a reindex would write into the old physical collection while the alias moves to the new one.
 * The sync re-enqueues itself and returns.
 */
export async function syncUnlessReindexing(deps: {
  reindexActive: () => Promise<boolean>
  requeue: (startAfterSeconds: number) => Promise<void>
  sync: () => Promise<unknown>
}): Promise<'synced' | 'deferred'> {
  if (await deps.reindexActive()) {
    await deps.requeue(SYNC_RETRY_DURING_REINDEX_SECONDS)
    return 'deferred'
  }
  await deps.sync()
  return 'synced'
}
