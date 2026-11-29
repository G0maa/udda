import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { testLogin } from './support/auth'
import { sql } from './support/compose'
import { contactUuidsByLastName, removeContacts, uniqueToken } from './support/contacts'
import { ADMIN, BASE_URL } from './support/env'

const SECRET = /^NUXT_WEBHOOKS_PARTNER_SECRET=(.*)$/m.exec(readFileSync('.env.docker', 'utf8'))?.[1] ?? ''
const lastName = uniqueToken('Partner')

function signed(body: string): Record<string, string> {
  const t = Math.floor(Date.now() / 1000)
  const v1 = createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex')
  return { 'content-type': 'application/json', 'x-webhook-signature': `t=${t},v1=${v1}` }
}

test.afterAll(async () => {
  await removeContacts(await contactUuidsByLastName(lastName))
  sql(`DELETE FROM public.user_notification WHERE notification_uuid IN (SELECT uuid FROM public.notification WHERE meta->>'inboundEventId' LIKE 'm8-%');
       DELETE FROM public.notification WHERE meta->>'inboundEventId' LIKE 'm8-%';
       DELETE FROM platform.inbound_event WHERE source = 'm8-fullstack';`)
})

test('signed partner.contact.created webhook → inbox → job → contact + notification → SSE dot without reload', async ({ page, context, request }) => {
  test.setTimeout(60_000)
  await testLogin(context, ADMIN)
  await context.request.patch(`${BASE_URL}/api/v1/me/notifications/mark-as-read`, { headers: { origin: BASE_URL } })
  await page.goto('/contacts', { waitUntil: 'networkidle' })
  const dot = page.getByTestId('notifications-unread-dot')
  await expect(dot).toHaveCount(0)

  const body = JSON.stringify({ specversion: '1.0', id: `m8-${randomUUID()}`, type: 'partner.contact.created', source: 'm8-fullstack', data: { firstName: 'Webhook', lastName, email: null, phone: null } })
  const response = await request.post(`${BASE_URL}/api/webhooks/partner`, { headers: signed(body), data: body })
  expect(response.status()).toBe(200)
  expect((await response.json()).duplicate).toBe(false)

  await expect(dot).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Open notifications' }).click()
  await expect(page.getByText(`Partner added contact Webhook ${lastName}`)).toBeVisible()

  await page.goto(`/contacts?search=${lastName}`, { waitUntil: 'networkidle' })
  await expect(async () => {
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByRole('link', { name: `Webhook ${lastName}` })).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 20_000 })
})
