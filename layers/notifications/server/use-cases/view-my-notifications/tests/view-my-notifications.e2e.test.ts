import { fetch } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { eventually } from '~~/test/support/eventually'
import { ADMIN_2 } from '~~/test/support/notification-fixtures'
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

describe('view-my-notifications', () => {
  it('lists the notification for its receiver, not for its sender', async () => {
    await sendTestNotification('Hello from admin 2')

    const received = await eventually(() => listFor(USERS.admin), items => items.length > 0, DELIVERY_TIMEOUT_MS)
    expect(received).toHaveLength(1)
    expect(received[0]).toMatchObject({ message: 'Hello from admin 2', readAt: null })
    expect(await listFor(ADMIN_2)).toHaveLength(0)
  })

  it('forbids users without notification permissions', async () => {
    const viewer = await loginWithCookie(USERS.viewer.sub, USERS.viewer.email)
    const response = await fetch('/api/v1/me/notifications', { headers: { cookie: viewer } })

    expect(response.status).toBe(403)
  })
})
