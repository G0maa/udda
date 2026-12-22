import { $fetch, url } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { nextEvent, readSse } from '~~/test/support/sse'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useContactSearch } from '../../../tests/contact-search-e2e-setup'
import { emptyContact, useContacts } from '../../../tests/contacts-e2e-setup'

const startedAt = new Date()
const app = await useE2eApp()
const { token, createSearchable, list, listUntil } = useContactSearch(app, useContacts(app))
let headers: Record<string, string>
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  headers = await app.bearer(USERS.admin)
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('sync-contact-search', () => {
  let anUuid: string
  let bartUuid: string

  it('finds new contacts after the sync job', async () => {
    anUuid = await createSearchable('An', `Peeters ${token}`)
    bartUuid = await createSearchable('Bart', `Janssens ${token}`)
    await createSearchable('Cleo', `Claes ${token}`, false)

    const all = await listUntil(result => result.meta.total === 3)
    expect(all.meta.total).toBe(3)
  })

  it('shows an update', async () => {
    await $fetch(`/api/v1/contacts/${anUuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'An', lastName: `Wouters ${token}`, email: `an.${token}@example.com`, isActive: true } })

    const result = await listUntil(r => r.items.some(item => item.name === `An Wouters ${token}`))
    expect(result.items.map(item => item.name)).toContain(`An Wouters ${token}`)
  })

  it('drops a deleted contact', async () => {
    await $fetch(`/api/v1/contacts/${bartUuid}`, { method: 'DELETE', headers })

    const result = await listUntil(r => !r.items.some(item => item.uuid === bartUuid))
    expect(result.items.map(item => item.uuid)).not.toContain(bartUuid)
    expect(result.meta.total).toBe(2)
  })

  it('advanced typesense_sync.last_synced_at', async () => {
    const { rows } = await app.pool.query(`SELECT last_synced_at FROM typesense_sync WHERE collection = 'contacts'`)
    expect(rows[0].last_synced_at.getTime()).toBeGreaterThanOrEqual(startedAt.getTime())
  })

  it('pings search.contacts.synced once a new contact is in Typesense', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const controller = new AbortController()
    const response = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      const events = readSse(response)
      await nextEvent(events, event => event.event === 'ready')
      await createSearchable('Dirk', `Maes ${token}`)

      const message = await nextEvent(events, event => event.event === 'message', 15_000)
      expect(JSON.parse(message.data)).toEqual({ topic: 'search.contacts.synced', payload: { collection: 'contacts' } })
      expect((await list()).items.map(item => item.name)).toContain(`Dirk Maes ${token}`)
    }
    finally {
      controller.abort()
    }
  })
})
