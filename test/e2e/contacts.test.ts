import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ContactDetailDto } from '#shared/contract/contact'
import { deleteContacts } from '../support/contacts'
import { TEST_DATABASE_URL, USERS } from '../support/env'
import { PNG_1PX } from '../support/png'
import { configureTestEnv } from './fixtures'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const created: string[] = []
const files: string[] = []
let headers: Record<string, string>
let viewerHeaders: Record<string, string>

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)), server: true, build: true, setupTimeout: 300_000 })

const emptyContact = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

const fullContact = {
  firstName: 'An',
  lastName: 'Peeters',
  email: 'An.Peeters@Example.com',
  phone: '+32 470 12 34 56',
  address: { placeName: null, placeId: null, country: 'Belgium', countryCode: 'BE', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: null, coordinates: { latitude: 51.05, longitude: 3.72 } },
  discount: { amount: 1250, currency: 'EUR', precision: 2 },
  balance: { amount: 990, currency: 'USD', precision: 2 },
  birthDate: '1990-05-17',
  fileUuid: null,
  avatarUuid: null,
}

async function createContact(body: object): Promise<string> {
  const { uuid } = await $fetch<{ uuid: string }>('/api/v1/contacts', { method: 'POST', headers, body })
  created.push(uuid)
  return uuid
}

beforeAll(async () => {
  headers = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
  viewerHeaders = { authorization: `Bearer ${await auth.sign(USERS.viewer)}` }
})

afterAll(async () => {
  await deleteContacts(pool, created)
  await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [files])
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [files])
  await pool.end()
  await auth.close()
})

describe('contacts', () => {
  it('creates a contact and returns every field', async () => {
    const response = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(fullContact) })
    expect(response.status).toBe(201)
    const { uuid } = await response.json() as { uuid: string }
    created.push(uuid)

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

  it('updates every field', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Before' })
    const before = await $fetch<ContactDetailDto>(`/api/v1/contacts/${uuid}`, { headers })
    await new Promise(resolve => setTimeout(resolve, 20))

    const response = await fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ ...fullContact, isActive: false }) })
    expect(response.status).toBe(204)

    const after = await $fetch<ContactDetailDto>(`/api/v1/contacts/${uuid}`, { headers })
    expect(after).toMatchObject({ firstName: 'An', isActive: false, phone: '+32470123456', birthDate: '1990-05-17' })
    expect(after.updatedAt > before.createdAt).toBe(true)
  })

  it('deletes softly and answers contact_not_found afterwards', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Gone' })

    expect((await fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers })).status).toBe(204)

    const get = await fetch(`/api/v1/contacts/${uuid}`, { headers })
    expect(get.status).toBe(404)
    expect(await get.json()).toEqual({ errors: [{ code: 'contact_not_found', status: '404', detail: `Contact with uuid ${uuid} not found` }] })
    expect((await fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers })).status).toBe(404)
    expect((await pool.query('SELECT deleted_at FROM contact WHERE uuid = $1', [uuid])).rows[0].deleted_at).not.toBeNull()
  })

  it('lets a read-only user read but not create', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Readable' })

    expect((await fetch(`/api/v1/contacts/${uuid}`, { headers: viewerHeaders })).status).toBe(200)
    const post = await fetch('/api/v1/contacts', { method: 'POST', headers: { ...viewerHeaders, 'content-type': 'application/json' }, body: JSON.stringify(emptyContact) })
    expect(post.status).toBe(403)
    expect((await post.json()).errors[0].code).toBe('forbidden')
  })

  it('logs created, updated and deleted events in order', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Events' })
    await $fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'Events', isActive: true } })
    await $fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers })

    const { rows } = await pool.query('SELECT type, subject_type, user_uuid FROM domain_event_log WHERE subject_id = $1 ORDER BY created_at', [uuid])
    expect(rows.map(row => row.type)).toEqual(['contact.created', 'contact.updated', 'contact.deleted'])
    expect(rows.every(row => row.subject_type === 'contact' && row.user_uuid !== null)).toBe(true)
  })

  it('lists the contact operations in the OpenAPI spec, phone as a string', async () => {
    const spec = await $fetch<{ paths: Record<string, Record<string, { requestBody?: { content: Record<string, { schema: { properties: Record<string, unknown> } }> } }>> }>('/api/spec.json')

    expect(Object.keys(spec.paths['/v1/contacts']!).sort()).toEqual(['get', 'post'])
    expect(Object.keys(spec.paths['/v1/contacts/{uuid}']!).sort()).toEqual(['delete', 'get', 'put'])
    const phone = spec.paths['/v1/contacts']!.post!.requestBody!.content['application/json']!.schema.properties.phone
    expect(JSON.stringify(phone)).toContain('"type":"string"')
  })
})

async function uploadedFile(name: string, mimeType: 'image/png' | 'application/pdf', confirm = true): Promise<string> {
  const file = await $fetch<{ uuid: string, uploadUrl: string }>('/api/v1/files', { method: 'POST', headers, body: { name, mimeType } })
  files.push(file.uuid)
  await globalThis.fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': mimeType } })
  if (confirm) {
    await $fetch(`/api/v2/files/${file.uuid}/confirm-upload`, { method: 'POST', headers, body: { blurHash: null } })
  }
  return file.uuid
}

describe('contact files', () => {
  it('returns the file and a presigned avatar', async () => {
    const avatarUuid = await uploadedFile('me.png', 'image/png')
    const fileUuid = await uploadedFile('cv.pdf', 'application/pdf')
    const uuid = await createContact({ ...emptyContact, firstName: 'Files', avatarUuid, fileUuid })

    const detail = await $fetch<ContactDetailDto>(`/api/v1/contacts/${uuid}`, { headers })
    expect(detail.file).toEqual({ uuid: fileUuid, name: 'cv.pdf', mimeType: 'application/pdf' })
    expect(Buffer.from(await (await globalThis.fetch(detail.avatar!.url)).arrayBuffer())).toEqual(PNG_1PX)
  })

  it('refuses an unconfirmed file and inserts nothing', async () => {
    const avatarUuid = await uploadedFile('late.png', 'image/png', false)
    const before = (await pool.query('SELECT count(*)::int AS n FROM contact')).rows[0].n

    const error = await $fetch('/api/v1/contacts', { method: 'POST', headers, body: { ...emptyContact, firstName: 'Nope', avatarUuid } }).catch(caught => caught)
    expect(error.status).toBe(404)
    expect(error.data.errors[0].code).toBe('file_not_found')
    expect((await pool.query('SELECT count(*)::int AS n FROM contact')).rows[0].n).toBe(before)
  })

  it('clears both references on update', async () => {
    const avatarUuid = await uploadedFile('me.png', 'image/png')
    const uuid = await createContact({ ...emptyContact, firstName: 'Clear', avatarUuid })

    await $fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'Clear', isActive: true, avatarUuid: null, fileUuid: null } })
    expect(await $fetch(`/api/v1/contacts/${uuid}`, { headers })).toMatchObject({ file: null, avatar: null })
  })
})
