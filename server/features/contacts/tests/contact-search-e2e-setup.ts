import { randomUUID } from 'node:crypto'
import { $fetch } from '@nuxt/test-utils/e2e'
import type { ContactIndexItemDto } from '~~/server/features/contacts/contact.schemas'
import { USERS } from '~~/test/support/env'
import { eventually } from '~~/test/support/eventually'
import type { E2eApp } from '~~/test/e2e/use-e2e-app'
import { emptyContact, type useContacts } from './contacts-e2e-setup'

type ListResult = { items: ContactIndexItemDto[], meta: { total: number } }

export function useContactSearch({ bearer }: E2eApp, { createContact }: ReturnType<typeof useContacts>) {
  // One token in every test contact, so the assertions only see this file's contacts.
  const token = `zq${randomUUID().slice(0, 8)}`

  async function list(query = ''): Promise<ListResult> {
    return $fetch<ListResult>(`/api/v1/contacts?search=${token}${query}`, { headers: await bearer(USERS.admin) })
  }

  /** Typesense is updated by a job after the commit: poll until the list shows what the test expects. */
  function listUntil(accept: (result: ListResult) => boolean, query = ''): Promise<ListResult> {
    return eventually(() => list(query), accept)
  }

  async function createSearchable(firstName: string, lastName: string, isActive = true): Promise<string> {
    const body = { ...emptyContact, firstName, lastName, email: `${firstName.toLowerCase()}.${token}@example.com` }
    const uuid = await createContact(body)
    if (!isActive) {
      await $fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers: await bearer(USERS.admin), body: { ...body, isActive: false } })
    }
    return uuid
  }

  return { token, createSearchable, list, listUntil }
}
