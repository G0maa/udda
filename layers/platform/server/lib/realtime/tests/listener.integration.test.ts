import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { createListener } from '../listener'

const url = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const pool = new pg.Pool({ connectionString: url })

afterAll(async () => {
  await pool.end()
})

function listen(channel: string, applicationName: string) {
  const messages: string[] = []
  const state = { reconnects: 0 }
  const listener = createListener({
    connectionString: url,
    channel,
    applicationName,
    onMessage: message => messages.push(message),
    onReconnect: () => {
      state.reconnects++
    },
    onError: () => {},
    retryDelayMs: 100,
  })
  return { listener, messages, state }
}

describe('createListener', () => {
  it('receives notifications and recovers from a terminated connection', async () => {
    const { listener, messages, state } = listen('realtime_test_a', 'udda-test-listen-a')
    await listener.start()

    try {
      await pool.query('SELECT pg_notify($1, $2)', ['realtime_test_a', 'one'])
      await expect.poll(() => messages).toEqual(['one'])

      await pool.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'udda-test-listen-a'`)
      await expect.poll(() => state.reconnects, { timeout: 5_000 }).toBe(1)

      await pool.query('SELECT pg_notify($1, $2)', ['realtime_test_a', 'two'])
      await expect.poll(() => messages).toEqual(['one', 'two'])
    }
    finally {
      await listener.close()
    }
  })

  it('delivers a notification from a transaction only when it commits', async () => {
    const { listener, messages } = listen('realtime_test_b', 'udda-test-listen-b')
    await listener.start()
    const client = await pool.connect()

    try {
      await client.query('BEGIN')
      await client.query('SELECT pg_notify($1, $2)', ['realtime_test_b', 'rolled-back'])
      await client.query('ROLLBACK')

      await client.query('BEGIN')
      await client.query('SELECT pg_notify($1, $2)', ['realtime_test_b', 'committed'])
      await new Promise(resolve => setTimeout(resolve, 300))
      expect(messages).toEqual([])
      await client.query('COMMIT')

      await expect.poll(() => messages).toEqual(['committed'])
    }
    finally {
      client.release()
      await listener.close()
    }
  })
})
