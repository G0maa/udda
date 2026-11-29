import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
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

describe('SSR dashboard', () => {
  it('redirects the index to the contacts page', async () => {
    const response = await fetch('/', { redirect: 'manual' })

    // Nitro's route-rule redirect defaults to 307.
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/contacts')
  })

  it('renders the dashboard layout on the server for a signed-in user', async () => {
    const cookie = await loginWithCookie('test-admin', 'test-admin@udda.local')
    const html = await (await fetch('/contacts', { headers: { cookie } })).text()
    const rendered = html.replace(/<script[\s\S]*?<\/script>/g, '')

    expect(rendered).toMatch(/<h1[^>]*>\s*Contacts\s*<\/h1>/)
    expect(rendered).toMatch(/<a[^>]*href="\/contacts"/)
    // The bell needs `me` (Pinia Colada, prefetched on the server).
    expect(rendered).toContain('aria-label="Open notifications"')
  })

  it('renders the contacts page for a contact viewer without the notifications bell', async () => {
    // The bell's query (notification.read.own) failed during SSR and turned the page into a 403.
    const cookie = await loginWithCookie('test-viewer', 'test-viewer@udda.local')
    const response = await fetch('/contacts', { headers: { cookie } })
    const rendered = (await response.text()).replace(/<script[\s\S]*?<\/script>/g, '')

    expect(response.status).toBe(200)
    expect(rendered).toMatch(/<h1[^>]*>\s*Contacts\s*<\/h1>/)
    expect(rendered).not.toContain('aria-label="Open notifications"')
  })

  it('keeps concurrent server renders for two users apart (no shared query cache)', async () => {
    const admin = await loginWithCookie('test-admin', 'test-admin@udda.local')
    const viewer = await loginWithCookie('test-viewer', 'test-viewer@udda.local')
    const users = Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? 'admin' : 'viewer'))

    const pages = await Promise.all(users.map(async (user) => {
      const html = await (await fetch('/contacts', { headers: { cookie: user === 'admin' ? admin : viewer } })).text()
      return { user, html: html.replace(/<script[\s\S]*?<\/script>/g, '') }
    }))

    for (const { user, html } of pages) {
      // Only the admin has contact.create and notification.read.own.
      expect(html.includes('New contact'), user).toBe(user === 'admin')
      expect(html.includes('aria-label="Open notifications"'), user).toBe(user === 'admin')
    }
  })

  it('sends anonymous visitors to the Zitadel login with the requested page', async () => {
    const response = await fetch('/contacts', { redirect: 'manual' })

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/auth/zitadel?returnTo=%2Fcontacts')
  })
})
