import { expect, test } from '@playwright/test'
import { testLogin } from './support/auth'
import { contactUuidsByLastName, removeContacts, uniqueToken } from './support/contacts'
import { ADMIN } from './support/env'

const lastName = uniqueToken('Crud')
/** The list reads Typesense, which the sync job updates a few seconds after the commit. */
const SYNC_TIMEOUT_MS = 20_000

test.afterAll(async () => {
  await removeContacts([...await contactUuidsByLastName(lastName), ...await contactUuidsByLastName(`${lastName}x`)])
})

test('create → edit → delete show in the list after the sync without a reload', async ({ page, context }) => {
  test.setTimeout(90_000)
  await testLogin(context, ADMIN)
  await page.goto(`/contacts?search=${lastName}`, { waitUntil: 'networkidle' })
  await expect(page.getByText('No contacts found')).toBeVisible()

  await page.getByRole('button', { name: 'New contact' }).click()
  await page.getByRole('textbox', { name: 'First name' }).fill('Crud')
  await page.getByRole('textbox', { name: 'Last name' }).fill(lastName)
  await page.getByRole('textbox', { name: 'Phone' }).fill('12345')
  await page.getByRole('button', { name: 'Save' }).click()
  // Same PhoneSchema as the API: the form refuses it before any request.
  await expect(page.getByText('Invalid phone number')).toBeVisible()
  await page.getByRole('textbox', { name: 'Phone' }).fill('+32 470 12 34 56')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(`Crud ${lastName} created`).first()).toBeVisible()
  await expect(page.getByRole('link', { name: `Crud ${lastName}` })).toBeVisible({ timeout: SYNC_TIMEOUT_MS })

  await page.getByRole('button', { name: `Actions for Crud ${lastName}` }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await page.getByRole('textbox', { name: 'Last name' }).fill(`${lastName}x`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(`Crud ${lastName}x updated`).first()).toBeVisible()
  await expect(page.getByRole('link', { name: `Crud ${lastName}x` })).toBeVisible({ timeout: SYNC_TIMEOUT_MS })

  // Behind the proxy the reload can land on the other replica, which renders the same list.
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByRole('link', { name: `Crud ${lastName}x` })).toBeVisible()

  await page.getByRole('button', { name: `Actions for Crud ${lastName}x` }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`Crud ${lastName}x deleted`).first()).toBeVisible()
  await expect(page.getByText('No contacts found')).toBeVisible({ timeout: SYNC_TIMEOUT_MS })
})
