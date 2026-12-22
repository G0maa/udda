import { fetch } from '@nuxt/test-utils/e2e'
import { traverseContractProcedures } from '@orpc/server'
import Redis from 'ioredis'
import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { contract } from '#shared/app.contract'
import { deleteContacts } from '../support/contacts'
import { TEST_DATABASE_URL } from '../support/env'
import { configureTestEnv, loginWithCookie } from './fixtures'
import { setupApp } from './setup-app'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const contacts: string[] = []

await setupApp()

afterAll(async () => {
  await deleteContacts(pool, contacts)
  await pool.end()
  await auth.close()
})

describe('GET /api/me', () => {
  it('returns a JSON:API 401 without credentials', async () => {
    const response = await fetch('/api/me')

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({
      errors: [{ code: 'unauthenticated', status: '401', detail: 'Authentication required' }],
    })
  })

  it('accepts a bearer token (mobile path)', async () => {
    const token = await auth.sign({ sub: 'test-admin', email: 'test-admin@udda.local' })
    const response = await fetch('/api/me', { headers: { authorization: `Bearer ${token}` } })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ email: 'test-admin@udda.local', permissions: ['all_permissions'] })
  })

  it('rejects an invalid bearer token', async () => {
    const response = await fetch('/api/me', { headers: { authorization: 'Bearer nope' } })

    expect(response.status).toBe(401)
  })

  it('accepts a cookie session (web path)', async () => {
    const cookie = await loginWithCookie('test-admin', 'test-admin@udda.local')
    const response = await fetch('/api/me', { headers: { cookie } })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ email: 'test-admin@udda.local' })
  })

  it('names the replica on API and plain routes', async () => {
    const cookie = await loginWithCookie('test-admin', 'test-admin@udda.local')

    expect((await fetch('/api/me', { headers: { cookie } })).headers.get('x-replica')).toBeTruthy()
    expect((await fetch('/healthz')).headers.get('x-replica')).toBeTruthy()
  })

  it('caches the user, its roles and the role permissions in Redis', async () => {
    const redis = new Redis(process.env.NUXT_REDIS_URL!)

    try {
      await redis.del('udda:user-auth.test-admin')
      const token = await auth.sign({ sub: 'test-admin', email: 'test-admin@udda.local' })
      const me = await (await fetch('/api/me', { headers: { authorization: `Bearer ${token}` } })).json()

      expect(JSON.parse((await redis.get('udda:user-auth.test-admin'))!)).toMatchObject({ userUuid: me.uuid, userId: 'test-admin' })
      expect(JSON.parse((await redis.get(`udda:user-role.${me.uuid}`))!)).toHaveLength(1)
      expect(await redis.ttl('udda:user-auth.test-admin')).toBeGreaterThan(7000)
    }
    finally {
      redis.disconnect()
    }
  })
})

describe('OpenAPI', () => {
  it('serves a spec containing /me with both security schemes', async () => {
    const response = await fetch('/api/spec.json')
    const spec = await response.json()

    expect(response.status).toBe(200)
    expect(spec.paths['/me'].get).toBeDefined()
    expect(Object.keys(spec.components.securitySchemes)).toEqual(['bearerAuth', 'cookieAuth'])
  })

  it('serves the docs UI', async () => {
    const response = await fetch('/api/docs')

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('<html')
  })

  it('lists every procedure of the app contract', async () => {
    const spec = await (await fetch('/api/spec.json')).json()
    const withoutRoute: string[] = []
    const missing: string[] = []
    let procedures = 0
    traverseContractProcedures({ router: contract, path: [] }, ({ contract: procedure, path }) => {
      procedures++
      const { method, path: route } = procedure['~orpc'].route
      if (method === undefined || route === undefined) withoutRoute.push(path.join('.'))
      else if (spec.paths[route]?.[method.toLowerCase()] === undefined) missing.push(`${method} ${route}`)
    })

    expect(procedures).toBeGreaterThan(0)
    // A procedure without a route has to be named here: it is never skipped silently.
    expect(withoutRoute).toEqual([])
    expect(missing).toEqual([])
  })
})

describe('domain event log', () => {
  it('logs an API write with its subject type and the acting user', async () => {
    const headers = { 'authorization': `Bearer ${await auth.sign({ sub: 'test-admin', email: 'test-admin@udda.local' })}`, 'content-type': 'application/json' }
    const me = await (await fetch('/api/me', { headers })).json()
    const response = await fetch('/api/v1/contacts', {
      method: 'POST',
      headers,
      body: JSON.stringify({ firstName: 'Event log', lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }),
    })
    expect(response.status).toBe(201)
    const { uuid } = await response.json()
    contacts.push(uuid)

    const { rows } = await pool.query('SELECT type, subject_type, user_uuid FROM domain_event_log WHERE subject_id = $1', [uuid])
    expect(rows).toEqual([{ type: 'contact.created', subject_type: 'contact', user_uuid: me.uuid }])
  })
})
