import { afterEach, describe, expect, it, vi } from 'vitest'
import { type EventSourceLike, RealtimeClient } from '../realtime-client'

class FakeSource implements EventSourceLike {
  readonly listeners = new Map<string, Array<(event: MessageEvent) => void>>()
  closed = false
  readyState = 0

  addEventListener(type: string, listener: (event: MessageEvent) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  close(): void {
    this.closed = true
    this.readyState = 2
  }

  emit(type: string, data = ''): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(new MessageEvent(type, { data }))
    }
  }
}

function setup() {
  const sources: FakeSource[] = []
  const client = new RealtimeClient(() => {
    const source = new FakeSource()
    sources.push(source)
    return source
  })
  return { client, sources }
}

describe('RealtimeClient', () => {
  it('connects lazily once and routes messages by topic', () => {
    const { client, sources } = setup()
    const received: unknown[] = []

    client.subscribe('t1', payload => received.push(payload))
    client.subscribe('t2', () => received.push('wrong topic'))
    sources[0]!.emit('message', JSON.stringify({ topic: 't1', payload: { id: 1 } }))

    expect(sources).toHaveLength(1)
    expect(received).toEqual([{ id: 1 }])
  })

  it('asks for a resync after a reconnect and on a server resync, not on the first open', () => {
    const { client, sources } = setup()
    let resyncs = 0
    client.onResync(() => resyncs++)
    client.subscribe('t1', () => {})

    sources[0]!.emit('open')
    sources[0]!.emit('open')
    sources[0]!.emit('resync')

    expect(resyncs).toBe(2)
  })

  it('stops delivering after unsubscribe', () => {
    const { client, sources } = setup()
    const received: unknown[] = []
    const off = client.subscribe('t1', payload => received.push(payload))

    off()
    sources[0]!.emit('message', JSON.stringify({ topic: 't1', payload: {} }))

    expect(received).toEqual([])
  })

  describe('after the browser gave up on the stream', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    // EventSource stops retrying on a non-200 answer (a 502 from the proxy while a replica restarts).
    it('opens a new stream with backoff and resyncs once it is open', () => {
      vi.useFakeTimers()
      const { client, sources } = setup()
      let resyncs = 0
      const received: unknown[] = []
      client.onResync(() => resyncs++)
      client.subscribe('t1', payload => received.push(payload))
      sources[0]!.emit('open')

      sources[0]!.readyState = 2
      sources[0]!.emit('error')
      expect(sources).toHaveLength(1)

      vi.advanceTimersByTime(1_000)
      expect(sources).toHaveLength(2)
      sources[1]!.readyState = 2
      sources[1]!.emit('error')
      vi.advanceTimersByTime(1_000)
      expect(sources).toHaveLength(2)
      vi.advanceTimersByTime(1_000)
      expect(sources).toHaveLength(3)

      sources[2]!.emit('open')
      sources[2]!.emit('message', JSON.stringify({ topic: 't1', payload: { id: 2 } }))
      expect(resyncs).toBe(1)
      expect(received).toEqual([{ id: 2 }])
    })

    it('leaves reconnecting to the browser while the stream is only interrupted', () => {
      vi.useFakeTimers()
      const { client, sources } = setup()
      client.subscribe('t1', () => {})

      sources[0]!.readyState = 0
      sources[0]!.emit('error')
      vi.advanceTimersByTime(60_000)

      expect(sources).toHaveLength(1)
    })

    it('does not reconnect after close()', () => {
      vi.useFakeTimers()
      const { client, sources } = setup()
      client.subscribe('t1', () => {})

      sources[0]!.readyState = 2
      sources[0]!.emit('error')
      client.close()
      vi.advanceTimersByTime(60_000)

      expect(sources).toHaveLength(1)
    })
  })
})
