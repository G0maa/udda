import pg from 'pg'
import { createStorage } from 'unstorage'
import { afterAll, describe, expect, it } from 'vitest'
import { createAuthCaches } from '../auth-caches'
import { createUserResolver } from '../user-resolver'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda',
})
// In-memory storage: the resolver logic is tested against Postgres; Redis is covered by e2e.
const resolve = createUserResolver(pool, createAuthCaches(pool, createStorage(), 7200))
const NEW_SUB = `resolver-test-${Date.now()}`

afterAll(async () => {
  await pool.query('DELETE FROM public."user" WHERE user_id = $1', [NEW_SUB])
  await pool.end()
})

describe('createUserResolver', () => {
  it('returns the seeded admin with all permissions', async () => {
    const user = await resolve({ sub: 'test-admin', email: 'test-admin@udda.local' })

    expect(user).toMatchObject({ sub: 'test-admin', email: 'test-admin@udda.local', permissions: ['all_permissions'] })
    expect(user.uuid).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('creates an unknown user once, without permissions', async () => {
    const first = await resolve({ sub: NEW_SUB, email: `${NEW_SUB}@udda.local` })
    const second = await resolve({ sub: NEW_SUB, email: `${NEW_SUB}@udda.local` })

    expect(first.permissions).toEqual([])
    expect(second.uuid).toBe(first.uuid)
  })

  it('handles concurrent first logins', async () => {
    const sub = `${NEW_SUB}-concurrent`
    try {
      const users = await Promise.all([1, 2, 3].map(() => resolve({ sub, email: `${sub}@udda.local` })))
      expect(new Set(users.map(user => user.uuid)).size).toBe(1)
    }
    finally {
      await pool.query('DELETE FROM public."user" WHERE user_id = $1', [sub])
    }
  })

  it('uses a placeholder email when the identity has none', async () => {
    const sub = `${NEW_SUB}-no-email`
    try {
      const user = await resolve({ sub, email: null })
      expect(user.email).toBe(`${sub}@no-email.invalid`)
    }
    finally {
      await pool.query('DELETE FROM public."user" WHERE user_id = $1', [sub])
    }
  })

  it('serves the second call from the caches', async () => {
    const storage = createStorage()
    const cached = createUserResolver(pool, createAuthCaches(pool, storage, 7200))
    const first = await cached({ sub: 'test-admin', email: 'test-admin@udda.local' })

    expect(await storage.getKeys()).toEqual(expect.arrayContaining(['user-auth.test-admin', `user-role.${first.uuid}`]))
    expect(await cached({ sub: 'test-admin', email: 'test-admin@udda.local' })).toEqual(first)
  })
})
