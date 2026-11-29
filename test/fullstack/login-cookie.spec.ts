import { expect, test } from '@playwright/test'
import { zitadelLogin } from './support/auth'
import { adminApi, createContact, removeContacts, uniqueToken, waitForSearch } from './support/contacts'
import { BASE_URL } from './support/env'

const lastName = uniqueToken('Cookie')
const created: string[] = []

test.beforeAll(async () => {
  const api = await adminApi()
  created.push(await createContact(api, { firstName: 'Login', lastName }))
  await waitForSearch(api, lastName, 1)
})

test.afterAll(async () => {
  await removeContacts(created)
})

test('cookie variant: Zitadel login from a deep link → server-rendered contacts with a session cookie', async ({ page, context }) => {
  await page.goto(`/contacts?search=${lastName}`)
  await page.waitForURL(url => !url.toString().startsWith(BASE_URL), { timeout: 10_000 })
  await zitadelLogin(page)
  await page.waitForURL(`${BASE_URL}/contacts?search=${lastName}`, { timeout: 15_000 })
  await expect(page.getByRole('link', { name: `Login ${lastName}` })).toBeVisible()

  const session = (await context.cookies(BASE_URL)).find(cookie => cookie.name === 'nuxt-auth-session')
  expect(session?.httpOnly).toBe(true)
  const html = await (await context.request.get(`/contacts?search=${lastName}`)).text()
  // Server-rendered markup for the session, not only the hydration payload.
  expect(html.replace(/<script[\s\S]*?<\/script>/g, '')).toContain(`Login ${lastName}`)
})
