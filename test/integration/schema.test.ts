import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda',
})

afterAll(async () => {
  await pool.end()
})

describe('bootstrapped schema', () => {
  it('contains the core tables the app uses', async () => {
    const { rows } = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
    )
    const tables = rows.map(row => row.table_name)

    expect(tables).toEqual(expect.arrayContaining(['user', 'role', 'user_role', 'contact', 'file', 'notification']))
  })

  it('contains the seeded admin with all permissions', async () => {
    const { rows } = await pool.query<{ email: string, permissions: string[] }>(
      `SELECT u.email, r.permissions
       FROM public."user" u
       JOIN public.user_role ur ON ur.user_uuid = u.uuid
       JOIN public.role r ON r.uuid = ur.role_uuid
       WHERE u.user_id = 'test-admin'`,
    )

    expect(rows).toEqual([{ email: 'test-admin@udda.local', permissions: ['all_permissions'] }])
  })

  it('contains a viewer with read-only contact permissions', async () => {
    const { rows } = await pool.query<{ permissions: string[] }>(
      `SELECT r.permissions
       FROM public."user" u
       JOIN public.user_role ur ON ur.user_uuid = u.uuid
       JOIN public.role r ON r.uuid = ur.role_uuid
       WHERE u.user_id = 'test-viewer'`,
    )

    expect(rows).toEqual([{ permissions: ['contact.read'] }])
  })
})
