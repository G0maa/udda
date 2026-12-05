import { randomUUID } from 'node:crypto'
import { $fetch, fetch, url } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN_2, ensureSecondAdmin, resetNotifications } from '~~/test/support/notification-fixtures'
import { TEST_DATABASE_URL, USERS } from '~~/test/support/env'
import { nextEvent, readSse } from '~~/test/support/sse'
import { configureTestEnv, loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { setupApp } from '~~/test/e2e/setup-app'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })

await setupApp()

let worker: Awaited<ReturnType<typeof startWorkerProcess>>

beforeAll(async () => {
  await ensureSecondAdmin(pool)
  worker = await startWorkerProcess()
}, 60_000)

beforeEach(async () => {
  await resetNotifications(pool)
})

afterAll(async () => {
  await worker.stop()
  await resetNotifications(pool)
  await pool.end()
  await auth.close()
})

describe('notifications layer', () => {
  it('delivers a test notification to another user over SSE, lists it and marks it as read', async () => {
    const origin = new URL(url('/')).origin
    const admin = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const sender = await loginWithCookie(ADMIN_2.sub, ADMIN_2.email)
    const me = await (await fetch('/api/me', { headers: { cookie: admin } })).json()
    const controller = new AbortController()
    const stream = await globalThis.fetch(url('/api/realtime'), { headers: { cookie: admin }, signal: controller.signal })
    const events = readSse(stream)
    const ready = await nextEvent(events, event => event.event === 'ready')
    expect(JSON.parse(ready.data).topics).toContain(`user.${me.uuid}.notification.created`)

    try {
      const sent = await fetch('/api/v1/notifications/test-notification', {
        method: 'POST',
        headers: { 'cookie': sender, origin, 'content-type': 'application/json' },
        body: JSON.stringify({ message: 'Hello from admin 2' }),
      })
      expect(sent.status).toBe(204)

      const message = JSON.parse((await nextEvent(events, event => event.event === 'message', 30_000)).data)
      expect(message.topic).toBe(`user.${me.uuid}.notification.created`)
      const { notificationUuid } = message.payload.data

      const list = await $fetch<{ items: Array<{ notificationUuid: string, message: string, readAt: string | null }> }>('/api/v1/me/notifications', { headers: { cookie: admin } })
      expect(list.items).toHaveLength(1)
      expect(list.items[0]).toMatchObject({ notificationUuid, message: 'Hello from admin 2', readAt: null })
      expect(await $fetch<{ amount: number, exceedsLimit: boolean }>('/api/v1/me/notifications/unread-count', { headers: { cookie: admin } })).toEqual({ amount: 1, exceedsLimit: false })

      const senderList = await $fetch<{ items: unknown[] }>('/api/v1/me/notifications', { headers: { cookie: sender } })
      expect(senderList.items).toHaveLength(0)

      const read = await fetch(`/api/v1/me/notifications/${notificationUuid}/mark-as-read`, { method: 'PATCH', headers: { cookie: admin, origin } })
      expect(read.status).toBe(204)
      expect(await $fetch<{ amount: number, exceedsLimit: boolean }>('/api/v1/me/notifications/unread-count', { headers: { cookie: admin } })).toEqual({ amount: 0, exceedsLimit: false })
    }
    finally {
      controller.abort()
    }
  })

  it('answers 404 in JSON:API format for an unknown notification', async () => {
    const admin = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const response = await fetch(`/api/v1/me/notifications/${randomUUID()}/mark-as-read`, {
      method: 'PATCH',
      headers: { cookie: admin, origin: new URL(url('/')).origin },
    })

    expect(response.status).toBe(404)
    expect((await response.json()).errors[0].code).toBe('user_notification_not_found')
  })

  it('forbids users without notification permissions', async () => {
    const viewer = await loginWithCookie(USERS.viewer.sub, USERS.viewer.email)
    const response = await fetch('/api/v1/me/notifications', { headers: { cookie: viewer } })

    expect(response.status).toBe(403)
  })

  it('server-renders the bell with the unread count', async () => {
    const admin = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const sender = await loginWithCookie(ADMIN_2.sub, ADMIN_2.email)
    await fetch('/api/v1/notifications/test-notification', {
      method: 'POST',
      headers: { 'cookie': sender, 'origin': new URL(url('/')).origin, 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'SSR' }),
    })
    const deadline = Date.now() + 30_000
    let amount = 0

    while (amount === 0 && Date.now() < deadline) {
      amount = (await $fetch<{ amount: number }>('/api/v1/me/notifications/unread-count', { headers: { cookie: admin } })).amount
      await new Promise(resolve => setTimeout(resolve, 250))
    }

    const html = await $fetch<string>('/contacts', { headers: { cookie: admin } })
    const rendered = html.replace(/<script[\s\S]*?<\/script>/g, '')

    // The bell (Nuxt UI button) plus a dot when there are unread notifications; Pinia Colada prefetched the
    // count on the server and put it in the payload.
    expect(rendered).toContain('aria-label="Open notifications"')
    expect(rendered).toContain('data-testid="notifications-unread-dot"')
    expect(html).toContain('unread-count')
    expect(html).toContain('"exceedsLimit"')
  })
})
