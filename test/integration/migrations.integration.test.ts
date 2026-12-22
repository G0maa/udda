import { readFileSync } from 'node:fs'
import { ALL_PERMISSIONS } from '@udda/platform/shared/utils/permissions'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PERMISSIONS } from '#shared/app.permissions'

const serverUrl = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'
const scratchName = `udda_migrations_${process.pid}`
const scratchUrl = serverUrl.replace(/\/[^/]+$/, `/${scratchName}`)
const admin = new pg.Pool({ connectionString: serverUrl, max: 1 })

beforeAll(async () => {
  await admin.query(`CREATE DATABASE ${scratchName}`)
})

afterAll(async () => {
  await admin.query(`DROP DATABASE IF EXISTS ${scratchName} WITH (FORCE)`)
  await admin.end()
})

describe('migrations on a new database', () => {
  it('apply in one run', async () => {
    const pool = new pg.Pool({ connectionString: scratchUrl, max: 1 })
    try {
      await migrate(drizzle({ client: pool }), { migrationsFolder: 'server/db/migrations' })

      const { rows } = await pool.query<{ data_type: string }>(`SELECT data_type FROM information_schema.columns WHERE table_name = 'notification' AND column_name = 'type'`)
      expect(rows).toEqual([{ data_type: 'text' }])
      const { rows: ids } = await pool.query<{ uuid_generate_v4: string }>('SELECT uuid_generate_v4()')
      expect(ids[0]!.uuid_generate_v4).toMatch(/^[0-9a-f-]{36}$/)
      const { rows: admins } = await pool.query<{ count: number }>(`SELECT count(*)::int AS count FROM role WHERE name = 'Udda admin'`)
      expect(admins).toEqual([{ count: 1 }])

      await pool.query(readFileSync('server/db/seed/dev.sql', 'utf8'))
      const { rows: granted } = await pool.query<{ permission: string }>('SELECT DISTINCT unnest(permissions) AS permission FROM role')
      const known: string[] = [ALL_PERMISSIONS, ...Object.values(PERMISSIONS)]
      expect(granted.map(row => row.permission).filter(permission => !known.includes(permission))).toEqual([])
      expect(granted.length).toBeGreaterThan(1)
    }
    finally {
      await pool.end()
    }
  })
})
