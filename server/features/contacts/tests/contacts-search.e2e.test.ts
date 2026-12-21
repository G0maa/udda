import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { $fetch, url } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ContactIndexItemDto } from '~~/server/features/contacts/contact.schemas'
import { deleteContacts, searchClient } from '~~/test/support/contacts'
import { TEST_DATABASE_URL, USERS } from '~~/test/support/env'
import { nextEvent, readSse } from '~~/test/support/sse'
import { configureTestEnv, loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { setupApp } from '~~/test/e2e/setup-app'

const run = promisify(execFile)
const root = fileURLToPath(new URL('../../../../', import.meta.url))
const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const created: string[] = []
// One token in every test contact, so the assertions only see this run's contacts.
const token = `zq${randomUUID().slice(0, 8)}`
const startedAt = new Date()
let headers: Record<string, string>
let worker: Awaited<ReturnType<typeof startWorkerProcess>>

await setupApp()

const emptyContact = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

type ListResult = { items: ContactIndexItemDto[], meta: { total: number } }

async function list(query: string): Promise<ListResult> {
  return $fetch<ListResult>(`/api/v1/contacts?search=${token}${query}`, { headers })
}

/** Typesense is updated by a job after the commit: poll until the list shows what the test expects. */
async function eventually(query: string, accept: (result: ListResult) => boolean): Promise<ListResult> {
  const deadline = Date.now() + 15_000
  let result = await list(query)
  while (!accept(result) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 250))
    result = await list(query)
  }
  return result
}

async function createContact(firstName: string, lastName: string, isActive = true): Promise<string> {
  const { uuid } = await $fetch<{ uuid: string }>('/api/v1/contacts', { method: 'POST', headers, body: { ...emptyContact, firstName, lastName, email: `${firstName.toLowerCase()}.${token}@example.com` } })
  created.push(uuid)
  if (!isActive) {
    await $fetch(`/api/v1/contacts/${uuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName, lastName, email: `${firstName.toLowerCase()}.${token}@example.com`, isActive: false } })
  }
  return uuid
}

/** The CLI from source (the test build has no cli.mjs; the bundled one runs in the full-stack suite's search-rebuild spec). */
function cli(...args: string[]) {
  return run(process.execPath, ['--import', 'tsx', 'server/cli.ts', ...args], { cwd: root, env: { ...process.env, NUXT_DATABASE_URL: TEST_DATABASE_URL } })
}

beforeAll(async () => {
  headers = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker.stop()
  await deleteContacts(pool, created)
  await pool.end()
  await auth.close()
})

describe('contacts search (Typesense)', () => {
  let anUuid: string
  let bartUuid: string

  it('finds new contacts after the sync job, with filter and sort', async () => {
    anUuid = await createContact('An', `Peeters ${token}`)
    bartUuid = await createContact('Bart', `Janssens ${token}`)
    await createContact('Cleo', `Claes ${token}`, false)

    const all = await eventually('', result => result.meta.total === 3)
    expect(all.meta.total).toBe(3)

    const inactive = await list('&filter[isActive]=false')
    expect(inactive.items.map(item => item.name)).toEqual([`Cleo Claes ${token}`])

    const desc = await list('&sort[0][key]=name&sort[0][order]=desc')
    expect(desc.items.map(item => item.name)).toEqual([`Cleo Claes ${token}`, `Bart Janssens ${token}`, `An Peeters ${token}`])
  })

  it('shows an update', async () => {
    await $fetch(`/api/v1/contacts/${anUuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'An', lastName: `Wouters ${token}`, email: `an.${token}@example.com`, isActive: true } })

    const result = await eventually('', r => r.items.some(item => item.name === `An Wouters ${token}`))
    expect(result.items.map(item => item.name)).toContain(`An Wouters ${token}`)
  })

  it('drops a deleted contact', async () => {
    await $fetch(`/api/v1/contacts/${bartUuid}`, { method: 'DELETE', headers })

    const result = await eventually('', r => !r.items.some(item => item.uuid === bartUuid))
    expect(result.items.map(item => item.uuid)).not.toContain(bartUuid)
    expect(result.meta.total).toBe(2)
  })

  it('reindexes once for two parallel CronJob runs and keeps the list complete', async () => {
    const before = (await searchClient.aliases('contacts').retrieve()).collection_name
    const outputs = await Promise.all([cli('enqueue', 'search.rebuild', '{"collection":"contacts"}'), cli('enqueue', 'search.rebuild', '{"collection":"contacts"}')])
    expect(outputs.filter(output => output.stdout.includes('enqueued'))).toHaveLength(1)

    const deadline = Date.now() + 30_000
    let state = ''
    while (state !== 'completed' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 250))
      const { rows } = await pool.query(`SELECT state FROM boss.job WHERE name = 'search.rebuild' AND created_on >= $1`, [startedAt])
      expect(rows.length).toBe(1)
      state = rows[0].state
    }
    expect(state).toBe('completed')

    const after = (await searchClient.aliases('contacts').retrieve()).collection_name
    expect(after).not.toBe(before)
    expect((await list('')).meta.total).toBe(2)
  })

  it('advanced typesense_sync.last_synced_at', async () => {
    const { rows } = await pool.query(`SELECT last_synced_at FROM typesense_sync WHERE collection = 'contacts'`)
    expect(rows[0].last_synced_at.getTime()).toBeGreaterThanOrEqual(startedAt.getTime())
  })

  it('pings search.contacts.synced once a new contact is in Typesense', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const controller = new AbortController()
    const response = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      const events = readSse(response)
      await nextEvent(events, event => event.event === 'ready')
      await createContact('Dirk', `Maes ${token}`)

      const message = await nextEvent(events, event => event.event === 'message', 15_000)
      expect(JSON.parse(message.data)).toEqual({ topic: 'search.contacts.synced', payload: { collection: 'contacts' } })
      expect((await list('')).items.map(item => item.name)).toContain(`Dirk Maes ${token}`)
    }
    finally {
      controller.abort()
    }
  })
})
