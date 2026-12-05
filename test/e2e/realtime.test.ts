import { fetch, url } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { TEST_DATABASE_URL, USERS } from '../support/env'
import { nextEvent, readSse } from '../support/sse'
import { configureTestEnv, loginWithCookie } from './fixtures'
import { setupApp } from './setup-app'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })

await setupApp()

afterAll(async () => {
  await pool.end()
  await auth.close()
})

describe('GET /api/realtime', () => {
  it('rejects anonymous visitors', async () => {
    expect((await fetch('/api/realtime')).status).toBe(401)
  })

  it('streams the user\'s own topics and nothing else', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const me = await (await fetch('/api/me', { headers: { cookie } })).json()
    const topic = `user.${me.uuid}.notification.created`
    const controller = new AbortController()
    const response = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      expect(response.headers.get('content-type')).toContain('text/event-stream')
      expect(response.headers.get('x-replica')).toBeTruthy()
      const events = readSse(response)
      const ready = await nextEvent(events, event => event.event === 'ready')
      // The app's topics plus the one the notifications layer adds.
      expect(JSON.parse(ready.data)).toEqual({ topics: [`user.${me.uuid}.export.finished`, 'search.contacts.synced', topic] })

      await pool.query('SELECT pg_notify($1, $2)', ['realtime', JSON.stringify({ topic: 'user.someone-else.notification.created', payload: { n: 1 } })])
      await pool.query('SELECT pg_notify($1, $2)', ['realtime', JSON.stringify({ topic, payload: { n: 2 } })])

      const message = await nextEvent(events, event => event.event === 'message')
      expect(JSON.parse(message.data)).toEqual({ topic, payload: { n: 2 } })
    }
    finally {
      controller.abort()
    }
  })
})
