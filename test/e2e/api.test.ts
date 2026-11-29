import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import Redis from 'ioredis'
import { afterAll, describe, expect, it } from 'vitest'
import { configureTestEnv, loginWithCookie } from './fixtures'

const auth = await configureTestEnv()

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: true,
  build: true,
  setupTimeout: 300_000,
})

afterAll(async () => {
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
})
