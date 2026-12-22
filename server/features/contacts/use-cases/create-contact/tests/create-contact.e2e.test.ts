import { $fetch, fetch } from '@nuxt/test-utils/e2e'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ContactDetailDto } from '~~/server/features/contacts/contact.schemas'
import { USERS } from '~~/test/support/env'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useFiles } from '../../../../files/tests/files-e2e-setup'
import { emptyContact, fullContact, useContacts } from '../../../tests/contacts-e2e-setup'

const app = await useE2eApp()
const { uploadedFile } = useFiles(app)
const { track } = useContacts(app)
let headers: Record<string, string>

beforeAll(async () => {
  headers = await app.bearer(USERS.admin)
})

describe('create-contact', () => {
  it('creates a contact and returns every field', async () => {
    const response = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(fullContact) })
    expect(response.status).toBe(201)
    const { uuid } = await response.json() as { uuid: string }
    track(uuid)

    const detail = await $fetch<ContactDetailDto>(`/api/v1/contacts/${uuid}`, { headers })
    const { fileUuid: _fileUuid, avatarUuid: _avatarUuid, ...sent } = fullContact
    expect(detail).toEqual({
      ...sent,
      uuid,
      createdAt: expect.stringMatching(/Z$/),
      updatedAt: expect.stringMatching(/Z$/),
      isActive: true,
      email: 'an.peeters@example.com',
      phone: '+32470123456',
      discount: { amount: 125000, currency: 'EUR', precision: 4 },
      file: null,
      avatar: null,
    })
  })

  it('rejects an invalid phone number with a JSON:API validation error', async () => {
    const response = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ ...emptyContact, phone: '12345' }) })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      errors: [{ code: 'validation_error', status: '400', detail: 'Invalid phone number', source: { pointer: '/phone' } }],
    })
  })

  it('rejects a discount in another currency', async () => {
    const response = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ ...emptyContact, discount: { amount: 1, currency: 'USD', precision: 0 } }) })

    expect(response.status).toBe(400)
    expect((await response.json()).errors[0].source).toEqual({ pointer: '/discount/currency' })
  })

  it('refuses an unconfirmed file and inserts nothing', async () => {
    const avatarUuid = await uploadedFile('late.png', 'image/png', { confirm: false })
    const before = (await app.pool.query('SELECT count(*)::int AS n FROM contact')).rows[0].n

    const error = await $fetch('/api/v1/contacts', { method: 'POST', headers, body: { ...emptyContact, firstName: 'Nope', avatarUuid } }).catch(caught => caught)
    expect(error.status).toBe(404)
    expect(error.data.errors[0].code).toBe('file_not_found')
    expect((await app.pool.query('SELECT count(*)::int AS n FROM contact')).rows[0].n).toBe(before)
  })

  it('forbids creating without contact.create', async () => {
    const viewerHeaders = await app.bearer(USERS.viewer)
    const post = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...viewerHeaders, 'content-type': 'application/json' }, body: JSON.stringify(emptyContact) })
    expect(post.status).toBe(403)
    expect((await post.json()).errors[0].code).toBe('forbidden')
  })

  it('takes phone as a string in the OpenAPI spec', async () => {
    const spec = await $fetch<{ paths: Record<string, Record<string, { requestBody?: { content: Record<string, { schema: { properties: Record<string, unknown> } }> } }>> }>('/api/spec.json')

    const phone = spec.paths['/v1/contacts']!.post!.requestBody!.content['application/json']!.schema.properties.phone
    expect(JSON.stringify(phone)).toContain('"type":"string"')
  })
})
