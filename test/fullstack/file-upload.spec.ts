import { expect, test } from '@playwright/test'
import { PNG_1PX } from '../support/png'
import { testLogin } from './support/auth'
import { adminApi, createContact, removeContacts, uniqueToken } from './support/contacts'
import { ADMIN } from './support/env'

const lastName = uniqueToken('Files')
const created: string[] = []
let contactUuid: string

test.beforeAll(async () => {
  contactUuid = await createContact(await adminApi(), { firstName: 'Upload', lastName })
  created.push(contactUuid)
})

test.afterAll(async () => {
  await removeContacts(created)
})

test('edit → file and avatar PUT straight to object storage → reload shows both (any replica)', async ({ page, context }) => {
  await testLogin(context, ADMIN)
  await page.goto(`/contacts/${contactUuid}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('textbox', { name: 'First name' }).waitFor()

  const puts: string[] = []
  page.on('request', request => request.method() === 'PUT' && puts.push(new URL(request.url()).host))
  const inputs = page.locator('input[type=file]')
  await inputs.nth(0).setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%test\n') })
  await inputs.nth(1).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG_1PX })
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(`Upload ${lastName} updated`).first()).toBeVisible()

  // The browser sent the files to object storage (cross-origin), not through the app or the proxy; then the API's PUT.
  expect(puts.filter(host => host === 's3.localhost:59000')).toHaveLength(2)

  for (let i = 0; i < 2; i++) {
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByRole('button', { name: 'cv.pdf' })).toBeVisible()
    const avatar = page.locator(`img[alt="Upload ${lastName}"]`)
    await expect(avatar).toBeVisible()
    expect(await avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  }
})

test('a type outside the allowed list shows the API message in a toast', async ({ page, context }) => {
  await testLogin(context, ADMIN)
  await page.goto(`/contacts/${contactUuid}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Remove cv.pdf' }).click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') })

  const response = page.waitForResponse(r => r.url().endsWith('/api/v1/files') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save' }).click()
  const body = await (await response).json()
  expect((await response).status()).toBe(400)
  await expect(page.getByText(body.errors[0].detail).first()).toBeVisible()
})
