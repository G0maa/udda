import { fetch, url } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { nextEvent, readSse } from '~~/test/support/sse'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { DELIVERY_TIMEOUT_MS, useNotifications } from '../../../tests/notifications-e2e-setup'

const app = await useE2eApp()
const { sendTestNotification, listFor } = useNotifications(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('send-test-notification', () => {
  it('delivers a test notification to another user over SSE', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const me = await (await fetch('/api/me', { headers: { cookie } })).json()
    const controller = new AbortController()
    const stream = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      const events = readSse(stream)
      const ready = await nextEvent(events, event => event.event === 'ready')
      expect(JSON.parse(ready.data).topics).toContain(`user.${me.uuid}.notification.created`)

      expect((await sendTestNotification('Hello from admin 2')).status).toBe(204)

      const message = JSON.parse((await nextEvent(events, event => event.event === 'message', DELIVERY_TIMEOUT_MS)).data)
      expect(message.topic).toBe(`user.${me.uuid}.notification.created`)
      const { notificationUuid } = message.payload.data
      expect((await listFor(USERS.admin)).map(item => item.notificationUuid)).toEqual([notificationUuid])
    }
    finally {
      controller.abort()
    }
  })
})
