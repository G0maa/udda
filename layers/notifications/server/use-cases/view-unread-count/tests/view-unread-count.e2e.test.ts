import { $fetch } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { eventually } from '~~/test/support/eventually'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { DELIVERY_TIMEOUT_MS, useNotifications } from '../../../tests/notifications-e2e-setup'

const app = await useE2eApp()
const { sendTestNotification, unreadCount } = useNotifications(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('view-unread-count', () => {
  it('server-renders the bell with the unread count', async () => {
    await sendTestNotification('SSR')
    await eventually(unreadCount, ({ amount }) => amount > 0, DELIVERY_TIMEOUT_MS)

    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const html = await $fetch<string>('/contacts', { headers: { cookie } })
    const rendered = html.replace(/<script[\s\S]*?<\/script>/g, '')

    // The bell (Nuxt UI button) plus a dot when there are unread notifications; Pinia Colada prefetched the
    // count on the server and put it in the payload.
    expect(rendered).toContain('aria-label="Open notifications"')
    expect(rendered).toContain('data-testid="notifications-unread-dot"')
    expect(html).toContain('unread-count')
    expect(html).toContain('"exceedsLimit"')
  })
})
