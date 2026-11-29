import { RealtimeClient, type RealtimeHandler } from '../utils/realtime-client'

let client: RealtimeClient | undefined

function useRealtimeClient(): RealtimeClient {
  client ??= new RealtimeClient(() => new EventSource('/api/realtime', { withCredentials: true }))
  return client
}

/** Browser only (no-op during SSR). `null` topic = not subscribed yet, e.g. while the user loads. */
export function useRealtime(topic: MaybeRefOrGetter<string | null>, handler: RealtimeHandler): void {
  if (import.meta.server) {
    return
  }

  watch(() => toValue(topic), (value, _previous, onCleanup) => {
    if (value !== null) {
      onCleanup(useRealtimeClient().subscribe(value, handler))
    }
  }, { immediate: true })
}

export function onRealtimeResync(handler: () => void): () => void {
  if (import.meta.server) {
    return () => {}
  }

  return useRealtimeClient().onResync(handler)
}
