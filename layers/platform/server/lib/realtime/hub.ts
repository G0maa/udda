import type { RealtimeMessage } from './publish'

export interface RealtimeClientHandle {
  topics: ReadonlySet<string>
  send(message: RealtimeMessage): void
  resync(): void
  close(): void
}

export interface Hub {
  add(client: RealtimeClientHandle): () => void
  dispatch(message: RealtimeMessage): void
  resyncAll(): void
  closeAll(): void
  readonly size: number
}

/** In-memory fan-out for this replica's SSE streams. Holds connections only, no shared state. */
export function createHub(): Hub {
  const clients = new Set<RealtimeClientHandle>()

  return {
    add(client) {
      clients.add(client)
      return () => {
        clients.delete(client)
      }
    },
    dispatch(message) {
      for (const client of clients) {
        if (client.topics.has(message.topic)) {
          client.send(message)
        }
      }
    },
    resyncAll() {
      for (const client of clients) {
        client.resync()
      }
    },
    closeAll() {
      for (const client of clients) {
        client.close()
      }
      clients.clear()
    },
    get size() {
      return clients.size
    },
  }
}
