import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_DATABASE_URL } from '../../test/support/env'

const run = promisify(execFile)
const root = fileURLToPath(new URL('../..', import.meta.url))
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })

async function cli(...args: string[]): Promise<string> {
  const { stdout } = await run(process.execPath, ['--import', 'tsx', 'server/cli.ts', ...args], {
    cwd: root,
    env: {
      ...process.env,
      NUXT_DATABASE_URL: TEST_DATABASE_URL,
      MIGRATIONS_FOLDER: 'server/db/migrations',
      NUXT_SEARCH_URL: process.env.NUXT_SEARCH_URL ?? 'http://localhost:58108',
      NUXT_SEARCH_API_KEY: process.env.NUXT_SEARCH_API_KEY ?? 'udda-typesense-key',
      NUXT_NATS_URL: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222',
    },
  })
  return stdout
}

// The CronJob stand-in `cron-search-rebuild`.
const CRON_JOB = 'search.rebuild'
const CRON_DATA = '{"collection":"contacts"}'

async function cronJobs(): Promise<number> {
  return (await pool.query<{ count: number }>(`SELECT count(*)::int AS count FROM boss.job WHERE name = $1`, [CRON_JOB])).rows[0]!.count
}

beforeAll(async () => {
  await cli('migrate')
  await pool.query(`DELETE FROM boss.job WHERE name = $1`, [CRON_JOB])
}, 60_000)

afterAll(async () => {
  await pool.query(`DELETE FROM boss.job WHERE name = $1`, [CRON_JOB])
  await pool.end()
})

describe('cli', () => {
  it('migrates idempotently, also when two runs start at once', async () => {
    const outputs = await Promise.all([cli('migrate'), cli('migrate')])

    for (const output of outputs) {
      expect(output).toContain('database: migrated')
      expect(output).toContain('jobs: schema boss, 7 queues')
      expect(output).toContain('inbox: platform.inbound_event')
      expect(output).toContain('search: contacts')
      expect(output).toContain('outbound: UDDA_EVENTS')
    }
    // One row per migration in the journal, none applied twice.
    const journal = JSON.parse(readFileSync(new URL('../db/migrations/meta/_journal.json', import.meta.url), 'utf8')) as { entries: unknown[] }
    expect((await pool.query<{ count: number }>('SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations')).rows[0]!.count).toBe(journal.entries.length)
  }, 60_000)

  it('enqueues the CronJob job once per singleton key', async () => {
    const outputs = await Promise.all([cli('enqueue', CRON_JOB, CRON_DATA), cli('enqueue', CRON_JOB, CRON_DATA)])

    expect(outputs.filter(output => output.includes('enqueued'))).toHaveLength(1)
    expect(outputs.filter(output => output.includes('skipped'))).toHaveLength(1)
    expect(await cronJobs()).toBe(1)
  }, 60_000)

  it('skips the CronJob job while the previous run is still active', async () => {
    await pool.query(`UPDATE boss.job SET state = 'active', started_on = now() WHERE name = $1`, [CRON_JOB])

    expect(await cli('enqueue', CRON_JOB, CRON_DATA)).toContain('skipped')
    expect(await cronJobs()).toBe(1)
  }, 60_000)

  it('rejects unknown jobs and invalid data', async () => {
    await expect(cli('enqueue', 'nope')).rejects.toMatchObject({ code: 1 })
    await expect(cli('enqueue', 'notifications.create-user-notifications', '{"unexpected":true}')).rejects.toMatchObject({ code: 1 })
  }, 60_000)
})
