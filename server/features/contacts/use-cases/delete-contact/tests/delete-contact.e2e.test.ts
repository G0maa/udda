import { fetch } from '@nuxt/test-utils/e2e'
import { beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { emptyContact, useContacts } from '../../../tests/contacts-e2e-setup'

const app = await useE2eApp()
const { createContact } = useContacts(app)
let headers: Record<string, string>

beforeAll(async () => {
  headers = await app.bearer(USERS.admin)
})

describe('delete-contact', () => {
  it('deletes softly and answers contact_not_found afterwards', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Gone' })

    expect((await fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers })).status).toBe(204)

    const get = await fetch(`/api/v1/contacts/${uuid}`, { headers })
    expect(get.status).toBe(404)
    expect(await get.json()).toEqual({ errors: [{ code: 'contact_not_found', status: '404', detail: `Contact with uuid ${uuid} not found` }] })
    expect((await fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers })).status).toBe(404)
    expect((await app.pool.query('SELECT deleted_at FROM contact WHERE uuid = $1', [uuid])).rows[0].deleted_at).not.toBeNull()
  })

  it('forbids a user without contact.delete', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Kept' })
    expect((await fetch(`/api/v1/contacts/${uuid}`, { method: 'DELETE', headers: await app.bearer(USERS.viewer) })).status).toBe(403)
  })
})
