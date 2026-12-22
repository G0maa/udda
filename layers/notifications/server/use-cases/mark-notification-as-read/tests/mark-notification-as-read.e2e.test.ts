import { randomUUID } from 'node:crypto'
import { fetch, url } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { eventually } from '~~/test/support/eventually'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { DELIVERY_TIMEOUT_MS, useNotifications } from '../../../tests/notifications-e2e-setup'

const app = await useE2eApp()
const { sendTestNotification, listFor, unreadCount } = useNotifications(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

async function markAsRead(notificationUuid: string): Promise<Response> {
  const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
  return fetch(`/api/v1/me/notifications/${notificationUuid}/mark-as-read`, { method: 'PATCH', headers: { cookie, origin: new URL(url('/')).origin } })
}

describe('mark-notification-as-read', () => {
  it('marks a notification as read and lowers the unread count', async () => {
    await sendTestNotification('Hello from admin 2')
    const [notification] = await eventually(() => listFor(USERS.admin), items => items.length > 0, DELIVERY_TIMEOUT_MS)
    expect(await unreadCount()).toEqual({ amount: 1, exceedsLimit: false })

    expect((await markAsRead(notification!.notificationUuid)).status).toBe(204)
    expect(await unreadCount()).toEqual({ amount: 0, exceedsLimit: false })
  })

  it('answers 404 in JSON:API format for an unknown notification', async () => {
    const response = await markAsRead(randomUUID())

    expect(response.status).toBe(404)
    expect((await response.json()).errors[0].code).toBe('user_notification_not_found')
  })
})
