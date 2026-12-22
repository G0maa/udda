import pg from 'pg'
import type { PgBoss } from 'pg-boss'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { executorFor, type SqlExecutor } from '../../sql'
import { createBoss, installBossSchema } from '../boss'
import { deadLetterQueueName, defineJob } from '../define'
import { enqueue } from '../enqueue'
import { ensureQueues } from '../queues'
import { defineJobHandler, startWorkers } from '../worker'

const url = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const SCHEMA = 'boss_test_jobs'
const pool = new pg.Pool({ connectionString: url })

const standardJob = defineJob({ name: 'test.standard', schema: z.object({ n: z.number() }), queue: {} })
const statelyJob = defineJob({
  name: 'test.stately',
  schema: z.object({ key: z.string() }),
  queue: { policy: 'stately' },
  singletonKey: data => `key-${data.key}`,
})
const exclusiveJob = defineJob({
  name: 'test.exclusive',
  schema: z.object({ key: z.string() }),
  queue: { policy: 'exclusive' },
  singletonKey: data => `key-${data.key}`,
})
const failingJob = defineJob({ name: 'test.failing', schema: z.object({}), queue: { retryLimit: 1, retryDelay: 0 } })

let boss: PgBoss

beforeAll(async () => {
  await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`)
  await installBossSchema(url, SCHEMA)
  boss = await createBoss({ connectionString: url, schema: SCHEMA, applicationName: 'udda-test-boss', max: 4, supervise: true }).start()
  await ensureQueues(boss, [standardJob, statelyJob, exclusiveJob, failingJob])
})

afterAll(async () => {
  await boss.stop({ graceful: false, close: true })
  await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`)
  await pool.end()
})

async function inTransaction<T>(commit: boolean, fn: (db: SqlExecutor) => Promise<T>): Promise<T> {
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const result = await fn(executorFor(client))
    await client.query(commit ? 'COMMIT' : 'ROLLBACK')
    return result
  }
  finally {
    client.release()
  }
}

describe('ensureQueues', () => {
  it('can run again on existing queues (every migrate run does)', async () => {
    await expect(ensureQueues(boss, [standardJob, statelyJob, exclusiveJob, failingJob])).resolves.toBeUndefined()
  })
})

describe('enqueue', () => {
  it('commits the job with the surrounding transaction', async () => {
    const id = await inTransaction(true, db => enqueue(boss, standardJob, { n: 1 }, { db }))

    expect(await boss.findJobs(standardJob.name, { id: id! })).toHaveLength(1)
  })

  it('drops the job when the transaction rolls back', async () => {
    const id = await inTransaction(false, db => enqueue(boss, standardJob, { n: 2 }, { db }))

    expect(id).not.toBeNull()
    expect(await boss.findJobs(standardJob.name, { id: id! })).toHaveLength(0)
  })

  it('validates the payload before sending', async () => {
    await expect(enqueue(boss, standardJob, { n: 'x' } as never)).rejects.toThrow()
  })

  it('ignores singletonKey on a standard queue', async () => {
    expect(await enqueue(boss, standardJob, { n: 3 }, { singletonKey: 'same' })).not.toBeNull()
    expect(await enqueue(boss, standardJob, { n: 3 }, { singletonKey: 'same' })).not.toBeNull()
  })

  it('keeps one queued job per singleton key on a stately queue', async () => {
    expect(await enqueue(boss, statelyJob, { key: 'a' })).not.toBeNull()
    expect(await enqueue(boss, statelyJob, { key: 'a' })).toBeNull()
    expect(await enqueue(boss, statelyJob, { key: 'b' })).not.toBeNull()
  })

  it('accepts a second job per singleton key on a stately queue once the first is active', async () => {
    const id = await enqueue(boss, statelyJob, { key: 'active' })
    await boss.fetch(statelyJob.name, { batchSize: 10 })
    expect((await boss.findJobs(statelyJob.name, { id: id! }))[0]).toMatchObject({ state: 'active' })

    expect(await enqueue(boss, statelyJob, { key: 'active' })).not.toBeNull()
  })

  it('keeps one job per singleton key on an exclusive queue while it is queued or active', async () => {
    expect(await enqueue(boss, exclusiveJob, { key: 'a' })).not.toBeNull()
    expect(await enqueue(boss, exclusiveJob, { key: 'a' })).toBeNull()
    expect(await boss.fetch(exclusiveJob.name)).toHaveLength(1)

    expect(await enqueue(boss, exclusiveJob, { key: 'a' })).toBeNull()
  })

  it('deduplicates inside a transaction without aborting it', async () => {
    const ids = await inTransaction(true, async (db) => {
      const first = await enqueue(boss, statelyJob, { key: 'tx' }, { db })
      const second = await enqueue(boss, statelyJob, { key: 'tx' }, { db })
      await db.executeSql('SELECT 1')
      return [first, second]
    })

    expect(ids[0]).not.toBeNull()
    expect(ids[1]).toBeNull()
  })
})

describe('workers', () => {
  it('retries a failing job, then copies it to the dead letter queue', async () => {
    let attempts = 0
    await startWorkers(boss, [defineJobHandler(failingJob, async () => {
      attempts++
      throw new Error('boom')
    })], { queues: [failingJob.name], concurrency: 1, pollingIntervalSeconds: 0.5 })

    const id = await enqueue(boss, failingJob, {})

    await expect.poll(async () => (await boss.findJobs(deadLetterQueueName(failingJob.name))).length, { timeout: 20_000, interval: 500 }).toBe(1)
    expect(attempts).toBe(2)
    expect((await boss.findJobs(failingJob.name, { id: id! }))[0]).toMatchObject({ state: 'failed', retryCount: 1 })
  })

  it('refuses to consume a queue without a handler', async () => {
    await expect(startWorkers(boss, [], { queues: [standardJob.name], concurrency: 1, pollingIntervalSeconds: 1 }))
      .rejects.toThrow('No handler for queue(s): test.standard')
  })
})
