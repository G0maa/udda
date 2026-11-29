import { expect, test } from '@playwright/test'
import { zitadelLogin } from './support/auth'
import { adminApi, createContact, removeContacts, uniqueToken, waitForSearch } from './support/contacts'
import { BASE_URL } from './support/env'

const lastName = uniqueToken('Spa')
const created: string[] = []

test.beforeAll(async () => {
  const api = await adminApi()
  created.push(await createContact(api, { firstName: 'Bearer', lastName }))
  await waitForSearch(api, lastName, 1)
})

test.afterAll(async () => {
  await removeContacts(created)
})

test('bearer variant: Zitadel login through oidc-client-ts → /spa/contacts, API calls bearer-only', async ({ page }) => {
  const apiCalls: { bearer: boolean, cookie: boolean }[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/')) {
      const headers = request.headers()
      apiCalls.push({ bearer: (headers.authorization ?? '').startsWith('Bearer '), cookie: headers.cookie !== undefined })
    }
  })

  await page.goto(`/spa/contacts?search=${lastName}`)
  await page.waitForURL(url => !url.toString().startsWith(BASE_URL), { timeout: 10_000 })
  await zitadelLogin(page)
  await page.waitForURL(`${BASE_URL}/spa/contacts?search=${lastName}`, { timeout: 15_000 })
  await expect(page.getByText(`Bearer ${lastName}`)).toBeVisible()

  expect(apiCalls.length).toBeGreaterThan(0)
  expect(apiCalls.every(call => call.bearer && !call.cookie)).toBe(true)
})
