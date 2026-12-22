import { $fetch, fetch, url } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, beforeEach } from 'vitest'
import { USERS } from '~~/test/support/env'
import { ADMIN_2, ensureSecondAdmin, resetNotifications } from '~~/test/support/notification-fixtures'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import type { E2eApp } from '~~/test/e2e/use-e2e-app'

/** A notification reaches its receivers through a job. */
export const DELIVERY_TIMEOUT_MS = 30_000

export function useNotifications({ pool }: E2eApp) {
  async function sendTestNotification(message: string): Promise<Response> {
    const cookie = await loginWithCookie(ADMIN_2.sub, ADMIN_2.email)
    return fetch('/api/v1/notifications/test-notification', {
      method: 'POST',
      headers: { cookie, 'origin': new URL(url('/')).origin, 'content-type': 'application/json' },
      body: JSON.stringify({ message }),
    })
  }

  async function listFor(user: { sub: string, email: string }) {
    const cookie = await loginWithCookie(user.sub, user.email)
    const { items } = await $fetch<{ items: Array<{ notificationUuid: string, message: string, readAt: string | null }> }>('/api/v1/me/notifications', { headers: { cookie } })
    return items
  }

  async function unreadCount() {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    return $fetch<{ amount: number, exceedsLimit: boolean }>('/api/v1/me/notifications/unread-count', { headers: { cookie } })
  }

  beforeAll(() => ensureSecondAdmin(pool))
  beforeEach(() => resetNotifications(pool))
  afterAll(() => resetNotifications(pool))

  return { sendTestNotification, listFor, unreadCount }
}
