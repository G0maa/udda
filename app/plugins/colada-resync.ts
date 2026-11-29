import { useQueryCache } from '@pinia/colada'

/** Realtime messages may have been missed while disconnected: refetch everything (store first, then ping). */
export default defineNuxtPlugin(() => {
  if (import.meta.server) {
    return
  }
  const queryCache = useQueryCache()
  onRealtimeResync(() => {
    void queryCache.invalidateQueries()
  })
})
