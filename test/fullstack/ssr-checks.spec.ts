import { expect, type Page, test } from '@playwright/test'
import { testLogin } from './support/auth'
import { adminApi, createContact, removeContacts, uniqueToken, waitForSearch } from './support/contacts'
import { ADMIN } from './support/env'

const lastName = uniqueToken('Ssr')
const created: string[] = []

test.beforeAll(async () => {
  const api = await adminApi()
  created.push(await createContact(api, { firstName: 'Hydration', lastName, email: 'hydration@example.com' }))
  await waitForSearch(api, lastName, 1)
})

test.afterAll(async () => {
  await removeContacts(created)
})

/** Stale-id bug: after hydration a label's `for` pointed at an id the control no longer had. */
async function danglingLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll('label[for]')]
    .map(label => label.getAttribute('for')!)
    .filter(id => document.getElementById(id) === null))
}

const ssrHtml = async (page: Page, path: string) => (await (await page.context().request.get(path)).text()).replace(/<script[\s\S]*?<\/script>/g, '')

test('(a) labels and accessible names hold after an SSR load and in the edit form', async ({ page, context }) => {
  await testLogin(context, ADMIN)
  await page.goto(`/contacts?search=${lastName}`, { waitUntil: 'networkidle' })

  expect(await danglingLabels(page)).toEqual([])
  await expect(page.getByRole('combobox', { name: 'Status filter' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Search contacts' })).toBeVisible()

  await page.getByRole('button', { name: `Actions for Hydration ${lastName}` }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  for (const name of ['First name', 'Last name', 'Email', 'Phone']) {
    await expect(page.getByRole('textbox', { name })).toBeVisible()
  }
  await expect(page.getByRole('switch', { name: 'Active' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'First name' })).toHaveValue('Hydration')
  expect(await danglingLabels(page)).toEqual([])
})

test('(b) "New contact" is disabled in the server markup and works after hydration', async ({ page, context }) => {
  await testLogin(context, ADMIN)
  expect(await ssrHtml(page, '/contacts')).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*New contact/)

  await page.goto('/contacts', { waitUntil: 'networkidle' })
  await expect(page.getByRole('button', { name: 'New contact' })).toBeEnabled()
  await page.getByRole('button', { name: 'New contact' }).click()
  await expect(page.getByRole('dialog', { name: 'New contact' })).toBeVisible()
})

test('(c) the detail page: disabled until hydration, labels and the edit form after an SSR load', async ({ page, context }) => {
  await testLogin(context, ADMIN)
  const html = await ssrHtml(page, `/contacts/${created[0]}`)
  expect(html).toContain(`Hydration ${lastName}`)
  expect(html).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*Edit/)

  await page.goto(`/contacts/${created[0]}`, { waitUntil: 'networkidle' })
  expect(await danglingLabels(page)).toEqual([])
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('hydration@example.com')
  expect(await danglingLabels(page)).toEqual([])
})

test('(d) the notifications popover is labelled by its trigger after an SSR load', async ({ page, context }) => {
  // The stale-id bug class, reproduced with Nuxt UI + Pinia Colada. The trigger keeps its server id
  // (`reka-popover-trigger-v-0-0-1-0`: useId() under the async boundaries of the queries' onServerPrefetch), the popover
  // content is created in the browser with `aria-labelledby="reka-popover-trigger-v-0-1"`, which no element has.
  // Fixed upstream by Nuxt 4.6.4 / Vue 3.5.45; this is now a regression guard.
  await testLogin(context, ADMIN)
  await page.goto('/contacts', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Open notifications' }).click()

  const labelledBy = await page.getByRole('dialog').getAttribute('aria-labelledby')
  expect(await page.evaluate(id => document.getElementById(id ?? '') !== null, labelledBy)).toBe(true)
})
