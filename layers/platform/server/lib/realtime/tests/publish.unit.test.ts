import { describe, expect, it } from 'vitest'
import type { SqlExecutor } from '../../sql'
import { MAX_PAYLOAD_BYTES, parseRealtimeMessage, publish, REALTIME_CHANNEL } from '../publish'

function fakeTx() {
  const calls: Array<{ text: string, values?: unknown[] }> = []
  const tx: SqlExecutor = { executeSql: async (text, values) => {
    calls.push({ text, values })
    return { rows: [] }
  } }
  return { tx, calls }
}

describe('publish', () => {
  it('sends pg_notify on the given transaction', async () => {
    const { tx, calls } = fakeTx()

    await publish(tx, 'user.u1.thing', { id: 'x' })

    expect(calls).toEqual([{ text: 'SELECT pg_notify($1, $2)', values: [REALTIME_CHANNEL, JSON.stringify({ topic: 'user.u1.thing', payload: { id: 'x' } })] }])
  })

  it('refuses payloads over the NOTIFY limit', async () => {
    await expect(publish(fakeTx().tx, 't', { data: 'x'.repeat(MAX_PAYLOAD_BYTES) })).rejects.toThrow('send IDs, not data')
  })
})

describe('parseRealtimeMessage', () => {
  it('parses valid messages and rejects others', () => {
    expect(parseRealtimeMessage('{"topic":"t","payload":{"a":1}}')).toEqual({ topic: 't', payload: { a: 1 } })
    expect(parseRealtimeMessage('{"topic":"t"}')).toBeNull()
    expect(parseRealtimeMessage('not json')).toBeNull()
  })
})
