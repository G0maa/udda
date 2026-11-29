import pg from 'pg'

export interface ListenerOptions {
  connectionString: string
  channel: string
  applicationName: string
  onMessage: (payload: string) => void
  /** A lost connection was re-established: notifications sent meanwhile are gone. */
  onReconnect: () => void
  onError: (error: unknown) => void
  retryDelayMs?: number
}

export interface Listener {
  start(): Promise<void>
  close(): Promise<void>
}

/** A dedicated, non-pooled connection: LISTEN belongs to one connection and must outlive pool recycling. */
export function createListener(options: ListenerOptions): Listener {
  let client: pg.Client | undefined
  let timer: NodeJS.Timeout | undefined
  let closed = false

  function discard(lost: pg.Client): void {
    lost.removeAllListeners()
    lost.on('error', () => {})
    lost.end().catch(() => {})
  }

  function scheduleReconnect(lost: pg.Client): void {
    if (closed || lost !== client || timer !== undefined) {
      return
    }

    client = undefined
    discard(lost)
    timer = setTimeout(() => {
      timer = undefined
      connect().then(options.onReconnect, (error) => {
        options.onError(error)
        if (client !== undefined) {
          scheduleReconnect(client)
        }
      })
    }, options.retryDelayMs ?? 1_000)
  }

  async function connect(): Promise<void> {
    const next = new pg.Client({ connectionString: options.connectionString, application_name: options.applicationName })

    next.on('notification', (message) => {
      if (message.channel === options.channel && message.payload !== undefined) {
        options.onMessage(message.payload)
      }
    })
    next.on('error', (error) => {
      options.onError(error)
      scheduleReconnect(next)
    })
    next.on('end', () => scheduleReconnect(next))

    client = next
    await next.connect()
    await next.query(`LISTEN ${next.escapeIdentifier(options.channel)}`)
  }

  return {
    async start() {
      try {
        await connect()
      }
      catch (error) {
        options.onError(error)
        if (client !== undefined) {
          scheduleReconnect(client)
        }
      }
    },
    async close() {
      closed = true
      clearTimeout(timer)
      const current = client
      client = undefined

      if (current !== undefined) {
        current.removeAllListeners()
        current.on('error', () => {})
        await current.end().catch(() => {})
      }
    },
  }
}
