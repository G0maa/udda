import { describe, expect, it } from 'vitest'
import { createHub, type RealtimeClientHandle } from '../hub'

function client(topics: string[]) {
  const received: string[] = []
  const handle: RealtimeClientHandle = {
    topics: new Set(topics),
    send: message => received.push(`message:${message.topic}`),
    resync: () => received.push('resync'),
    close: () => received.push('close'),
  }
  return { handle, received }
}

describe('createHub', () => {
  it('delivers a message only to clients subscribed to its topic', () => {
    const hub = createHub()
    const a = client(['t1'])
    const b = client(['t2'])
    hub.add(a.handle)
    hub.add(b.handle)

    hub.dispatch({ topic: 't1', payload: {} })

    expect(a.received).toEqual(['message:t1'])
    expect(b.received).toEqual([])
  })

  it('resyncs and closes every client, and forgets removed ones', () => {
    const hub = createHub()
    const a = client(['t1'])
    const b = client(['t1'])
    const removeB = hub.add(b.handle)
    hub.add(a.handle)
    removeB()

    hub.resyncAll()
    hub.closeAll()

    expect(a.received).toEqual(['resync', 'close'])
    expect(b.received).toEqual([])
    expect(hub.size).toBe(0)
  })
})
