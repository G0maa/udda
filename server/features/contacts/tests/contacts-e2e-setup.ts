import { $fetch } from '@nuxt/test-utils/e2e'
import { afterAll } from 'vitest'
import { deleteContacts } from '~~/test/support/contacts'
import { USERS } from '~~/test/support/env'
import type { E2eApp } from '~~/test/e2e/use-e2e-app'

export const emptyContact = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

export const fullContact = {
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

/** Contacts reference files: call `useFiles` first, so its cleanup runs after this one. */
export function useContacts({ pool, bearer }: E2eApp) {
  const created: string[] = []

  function track(uuid: string): void {
    created.push(uuid)
  }

  async function createContact(body: object): Promise<string> {
    const { uuid } = await $fetch<{ uuid: string }>('/api/v1/contacts', { method: 'POST', headers: await bearer(USERS.admin), body })
    track(uuid)
    return uuid
  }

  afterAll(() => deleteContacts(pool, created))

  return { createContact, track }
}
