import { $fetch, fetch } from '@nuxt/test-utils/e2e'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ContractOutputs } from '#shared/app.contract'
import { USERS } from '~~/test/support/env'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useFiles } from '../../../../files/tests/files-e2e-setup'
import { emptyContact, fullContact, useContacts } from '../../../tests/contacts-e2e-setup'

const app = await useE2eApp()
const { uploadedFile } = useFiles(app)
const { createContact } = useContacts(app)
let headers: Record<string, string>

beforeAll(async () => {
  headers = await app.bearer(USERS.admin)
})

describe('update-contact', () => {
  it('updates every field', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Before' })
    const before = await $fetch<ContractOutputs['contacts']['get']>(`/api/v1/contacts/${uuid}`, { headers })
    await new Promise(resolve => setTimeout(resolve, 20))

    const response = await fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ ...fullContact, isActive: false }) })
    expect(response.status).toBe(204)

    const after = await $fetch<ContractOutputs['contacts']['get']>(`/api/v1/contacts/${uuid}`, { headers })
    expect(after).toMatchObject({ firstName: 'An', isActive: false, phone: '+32470123456', birthDate: '1990-05-17' })
    expect(after.updatedAt > before.createdAt).toBe(true)
  })

  it('clears both references on update', async () => {
    const avatarUuid = await uploadedFile('me.png', 'image/png')
    const uuid = await createContact({ ...emptyContact, firstName: 'Clear', avatarUuid })

    await $fetch<unknown>(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'Clear', isActive: true, avatarUuid: null, fileUuid: null } })
    expect(await $fetch<ContractOutputs['contacts']['get']>(`/api/v1/contacts/${uuid}`, { headers })).toMatchObject({ file: null, avatar: null })
  })

  it('forbids a user without contact.update', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Kept' })
    const response = await fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers: { ...await app.bearer(USERS.viewer), 'content-type': 'application/json' }, body: JSON.stringify({ ...emptyContact, isActive: true }) })
    expect(response.status).toBe(403)
  })
})
