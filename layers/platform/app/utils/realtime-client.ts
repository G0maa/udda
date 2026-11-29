export type RealtimeHandler = (payload: Record<string, unknown>) => void

export interface EventSourceLike {
  /** 2 = CLOSED: the browser gave up (non-200 answer, e.g. a 502 while a replica restarts). */
  readonly readyState: number
  addEventListener(type: string, listener: (event: MessageEvent) => void): void
  close(): void
}

const CLOSED = 2
const FIRST_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000

/**
 * One EventSource per browser tab. The server decides the topics; the client only routes
 * messages by topic. After a reconnect or a server "resync", messages may have been missed, so the
 * resync handlers refetch (the database is the source of truth). EventSource retries interrupted
 * streams itself, but gives up for good on a non-200 answer; then a new one is opened with backoff.
 */
export class RealtimeClient {
  private source: EventSourceLike | undefined
  private opened = false
  private retryMs = FIRST_RETRY_MS
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private readonly handlers = new Map<string, Set<RealtimeHandler>>()
  private readonly resyncHandlers = new Set<() => void>()

  constructor(private readonly connect: () => EventSourceLike) {}

  subscribe(topic: string, handler: RealtimeHandler): () => void {
    this.ensureConnected()

    let topicHandlers = this.handlers.get(topic)

    if (topicHandlers === undefined) {
      topicHandlers = new Set()
      this.handlers.set(topic, topicHandlers)
    }

    topicHandlers.add(handler)

    return () => {
      topicHandlers.delete(handler)
    }
  }

  onResync(handler: () => void): () => void {
    this.resyncHandlers.add(handler)
    return () => {
      this.resyncHandlers.delete(handler)
    }
  }

  close(): void {
    clearTimeout(this.retryTimer)
    this.retryTimer = undefined
    this.source?.close()
    this.source = undefined
    this.opened = false
  }

  private ensureConnected(): void {
    if (this.source !== undefined) {
      return
    }

    const source = this.connect()

    source.addEventListener('open', () => {
      this.retryMs = FIRST_RETRY_MS

      if (this.opened) {
        this.resync()
      }
      this.opened = true
    })
    source.addEventListener('error', () => {
      if (source.readyState === CLOSED && this.source === source) {
        this.source = undefined
        this.scheduleReconnect()
      }
    })
    source.addEventListener('resync', () => this.resync())
    source.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as { topic: string, payload: Record<string, unknown> }

      for (const handler of this.handlers.get(message.topic) ?? []) {
        handler(message.payload)
      }
    })

    this.source = source
  }

  private scheduleReconnect(): void {
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      this.ensureConnected()
    }, this.retryMs)
    this.retryMs = Math.min(this.retryMs * 2, MAX_RETRY_MS)
  }

  private resync(): void {
    for (const handler of this.resyncHandlers) {
      handler()
    }
  }
}
