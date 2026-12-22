import { describe, expect, it, vi } from 'vitest'
import { SYNC_RETRY_DURING_REINDEX_SECONDS, syncUnlessReindexing } from '../sync-search-collection.guard'

describe('syncUnlessReindexing', () => {
  it('syncs when no reindex runs', async () => {
    const sync = vi.fn(async () => 'incremental')
    const requeue = vi.fn(async () => {})

    expect(await syncUnlessReindexing({ reindexActive: async () => false, requeue, sync })).toBe('synced')
    expect(sync).toHaveBeenCalledOnce()
    expect(requeue).not.toHaveBeenCalled()
  })

  it('re-enqueues itself instead of syncing during a reindex', async () => {
    const sync = vi.fn(async () => 'incremental')
    const requeue = vi.fn(async () => {})

    expect(await syncUnlessReindexing({ reindexActive: async () => true, requeue, sync })).toBe('deferred')
    expect(sync).not.toHaveBeenCalled()
    expect(requeue).toHaveBeenCalledWith(SYNC_RETRY_DURING_REINDEX_SECONDS)
  })
})
