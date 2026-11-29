import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { testLogin } from './support/auth'
import { sql } from './support/compose'
import { adminApi, createContact, removeContacts, removeExports, uniqueToken } from './support/contacts'
import { ADMIN } from './support/env'

const lastName = uniqueToken('Export')
const created: string[] = []
const exports: string[] = []

test.beforeAll(async () => {
  created.push(await createContact(await adminApi(), { firstName: 'Csv', lastName }))
})

test.afterAll(async () => {
  await removeContacts(created)
  await removeExports(exports)
})

// The compose worker runs with EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 (for worker-killed.spec.ts), so this takes ~9 s.
test('Export → worker → S3 → pg_notify → SSE on the replica holding the page → download contacts.csv', async ({ page, context }) => {
  test.setTimeout(60_000)
  await testLogin(context, ADMIN)
  await page.goto('/contacts', { waitUntil: 'networkidle' })

  const download = page.waitForEvent('download', { timeout: 40_000 })
  const requested = page.waitForResponse(response => response.url().endsWith('/api/v1/contacts/export'))
  await page.getByRole('button', { name: 'Export' }).click()
  exports.push((await (await requested).json()).exportUuid)
  await expect(page.getByText('Export started').first()).toBeVisible()
  const file = await download

  expect(file.suggestedFilename()).toBe('contacts.csv')
  const csv = await readFile(await file.path(), 'utf8')
  expect(csv.split('\r\n')[0]).toBe('uuid,firstName,lastName,email,phone')
  expect(csv).toContain(`${created[0]},Csv,${lastName},,`)
  expect(sql(`SELECT status FROM export WHERE uuid = '${exports[0]}'`)).toBe('succeeded')
})
