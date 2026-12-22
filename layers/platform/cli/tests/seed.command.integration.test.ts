import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { seedCommand } from '../seed.command'

const serverUrl = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const scratchName = `udda_seed_${process.pid}`
const scratchUrl = serverUrl.replace(/\/[^/]+$/, `/${scratchName}`)
const admin = new pg.Pool({ connectionString: serverUrl, max: 1 })
const pool = new pg.Pool({ connectionString: scratchUrl, max: 1 })
const command = seedCommand({ file: 'server/db/seed/dev.sql' })
const commandWithAdmin = seedCommand({ file: 'server/db/seed/dev.sql', settings: { 'udda.dev_admin_user_id': 'UDDA_DEV_ADMIN_USER_ID' } })

function runSeed(): Promise<number> {
  return command.run([], { env: { NUXT_DATABASE_URL: scratchUrl }, log: () => {} })
}

function runSeedWithAdmin(userId: string): Promise<number> {
  return commandWithAdmin.run([], { env: { NUXT_DATABASE_URL: scratchUrl, UDDA_DEV_ADMIN_USER_ID: userId }, log: () => {} })
}

async function adminRoles() {
  const { rows } = await pool.query<{ userId: string, roles: string[] }>(`
    SELECT u.user_id AS "userId", array_agg(r.name ORDER BY r.name) AS roles
    FROM "user" u
    JOIN user_role ur ON ur.user_uuid = u.uuid
    JOIN role r ON r.uuid = ur.role_uuid
    WHERE u.email = 'admin@udda.local'
    GROUP BY u.user_id`)
  return rows[0]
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
  await migrate(drizzle({ client: pool }), { migrationsFolder: 'server/db/migrations' })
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

  it('skips the dev admin when its id is not set', async () => {
    await runSeed()

    expect(await adminRoles()).toBeUndefined()
  })

  it('grants the dev admin Udda admin, once', async () => {
    await runSeedWithAdmin('zitadel-1')
    await runSeedWithAdmin('zitadel-1')

    expect(await adminRoles()).toEqual({ userId: 'zitadel-1', roles: ['Udda admin'] })
  })

  it('relinks the dev admin when Zitadel gives it a new id', async () => {
    await runSeedWithAdmin('zitadel-2')

    expect(await adminRoles()).toEqual({ userId: 'zitadel-2', roles: ['Udda admin'] })
  })
})
