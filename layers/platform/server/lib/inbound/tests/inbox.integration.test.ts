import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { executorFor } from '../../sql'
import { installInboxSchema, receiveInboundEvent } from '../inbox'

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda' })

async function inTransaction<T>(work: (client: pg.PoolClient) => Promise<T>, commit = true): Promise<T> {
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query(commit ? 'COMMIT' : 'ROLLBACK')
    return result
  }
  finally {
    client.release()
  }
}

function event(id: string) {
  return { id, type: 'test.happened', source: 'inbox-test', data: { n: 1 } }
}

beforeAll(async () => {
  await installInboxSchema(executorFor(pool))
  await installInboxSchema(executorFor(pool))
})

afterAll(async () => {
  await pool.query(`DELETE FROM platform.inbound_event WHERE source = 'inbox-test'`)
  await pool.end()
})

describe('inbox', () => {
  it('stores an event once and runs onNew only for the first copy', async () => {
    const id = `inbox-${randomUUID()}`
    const onNew = vi.fn(async () => {})

    const first = await inTransaction(client => receiveInboundEvent(executorFor(client), event(id), 'webhook', onNew))
    const second = await inTransaction(client => receiveInboundEvent(executorFor(client), event(id), 'broker', onNew))

    expect(first.duplicate).toBe(false)
    expect(first.inboundEventUuid).not.toBeNull()
    expect(second).toEqual({ inboundEventUuid: null, duplicate: true })
    expect(onNew).toHaveBeenCalledTimes(1)
    expect(onNew).toHaveBeenCalledWith(first.inboundEventUuid)
    const { rows } = await pool.query('SELECT via FROM platform.inbound_event WHERE event_id = $1', [id])
    expect(rows).toEqual([{ via: 'webhook' }])
  })

  it('keeps nothing when the transaction rolls back', async () => {
    const id = `inbox-${randomUUID()}`

    await inTransaction(client => receiveInboundEvent(executorFor(client), event(id), 'webhook', async () => {}), false)

    expect((await pool.query('SELECT 1 FROM platform.inbound_event WHERE event_id = $1', [id])).rowCount).toBe(0)
  })

  it('lets exactly one of two concurrent copies through', async () => {
    const id = `inbox-${randomUUID()}`
    const results = await Promise.all([1, 2].map(() =>
      inTransaction(client => receiveInboundEvent(executorFor(client), event(id), 'webhook', async () => {})),
    ))

    expect(results.map(result => result.duplicate).sort()).toEqual([false, true])
  })
})
