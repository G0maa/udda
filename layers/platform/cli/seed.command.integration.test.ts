import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { seedCommand } from './seed.command'

const serverUrl = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const scratchName = `udda_seed_${process.pid}`
const scratchUrl = serverUrl.replace(/\/[^/]+$/, `/${scratchName}`)
const admin = new pg.Pool({ connectionString: serverUrl, max: 1 })
const pool = new pg.Pool({ connectionString: scratchUrl, max: 1 })
const command = seedCommand({ file: 'db/seed/dev.sql' })

function runSeed(): Promise<number> {
  return command.run([], { env: { NUXT_DATABASE_URL: scratchUrl }, log: () => {} })
}

async function counts() {
  const { rows } = await pool.query<{ users: number, roles: number, links: number }>(`
    SELECT
      (SELECT count(*)::int FROM "user" WHERE user_id IN ('test-admin', 'test-viewer')) AS users,
      (SELECT count(*)::int FROM role WHERE name = 'Contact viewer') AS roles,
      (SELECT count(*)::int FROM user_role) AS links`)
  return rows[0]
}

beforeAll(async () => {
  await admin.query(`CREATE DATABASE ${scratchName}`)
  await migrate(drizzle({ client: pool }), { migrationsFolder: 'db/drizzle' })
})

afterAll(async () => {
  await pool.end()
  await admin.query(`DROP DATABASE IF EXISTS ${scratchName} WITH (FORCE)`)
  await admin.end()
})

describe('seed command', () => {
  it('loads the dev users once, however often it runs', async () => {
    expect(await runSeed()).toBe(0)
    expect(await runSeed()).toBe(0)
    expect(await Promise.all([runSeed(), runSeed()])).toEqual([0, 0])

    expect(await counts()).toEqual({ users: 2, roles: 1, links: 2 })
  })
})
