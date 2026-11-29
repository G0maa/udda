import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup, url } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createFileStorage } from '../../layers/platform/server/lib/files/storage'
import { deleteContacts } from '../support/contacts'
import { TEST_DATABASE_URL, USERS } from '../support/env'
import { TEST_FILE_STORAGE } from '../support/files'
import { ADMIN_2, ensureSecondAdmin } from '../support/notification-fixtures'
import { nextEvent, readSse } from '../support/sse'
import { configureTestEnv, loginWithCookie } from './fixtures'
import { startWorkerProcess } from './role-process'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const storage = createFileStorage(TEST_FILE_STORAGE)
const contacts: string[] = []
const exports: string[] = []
let headers: Record<string, string>
let worker: Awaited<ReturnType<typeof startWorkerProcess>>

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)), server: true, build: true, setupTimeout: 300_000 })

const emptyContact = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

interface ExportView { uuid: string, status: string, fileName: string | null, downloadUrl: string | null, errorMessage: string | null }

async function requestExport(): Promise<string> {
  const response = await fetch('/api/v1/contacts/export', { method: 'POST', headers })
  expect(response.status).toBe(201)
  const { exportUuid } = await response.json() as { exportUuid: string }
  exports.push(exportUuid)
  return exportUuid
}

async function jobState(exportUuid: string): Promise<{ state: string, retry_count: number } | undefined> {
  const { rows } = await pool.query(`SELECT state, retry_count FROM boss.job WHERE name = 'contacts.export' AND data->>'exportUuid' = $1`, [exportUuid])
  return rows[0]
}

async function waitFor<T>(read: () => Promise<T>, accept: (value: T) => boolean, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let value = await read()
  while (!accept(value) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 200))
    value = await read()
  }
  return value
}

beforeAll(async () => {
  headers = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
  await ensureSecondAdmin(pool)
  worker = await startWorkerProcess()
  for (const body of [{ ...emptyContact, firstName: 'An, "the" baker', lastName: 'Peeters' }, { ...emptyContact, firstName: 'Bart', lastName: 'Janssens', phone: '+32470123456' }]) {
    const { uuid } = await $fetch<{ uuid: string }>('/api/v1/contacts', { method: 'POST', headers, body })
    contacts.push(uuid)
  }
}, 60_000)

afterAll(async () => {
  await worker.stop()
  await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [exports])
  await pool.query('DELETE FROM export WHERE uuid = ANY($1)', [exports])
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [exports])
  await pool.query(`DELETE FROM boss.job WHERE name LIKE 'contacts.export%' AND data->>'exportUuid' = ANY($1)`, [exports])
  for (const exportUuid of exports) {
    await storage.delete(`exports/${exportUuid}.csv`).catch(() => {})
  }
  await deleteContacts(pool, contacts)
  await pool.end()
  await auth.close()
})

describe('contacts export', () => {
  it('writes the CSV in the worker, pings the browser and serves a download', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const me = await (await fetch('/api/me', { headers: { cookie } })).json() as { uuid: string }
    const controller = new AbortController()
    const stream = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      const events = readSse(stream)
      const ready = await nextEvent(events, event => event.event === 'ready')
      expect(JSON.parse(ready.data).topics).toContain(`user.${me.uuid}.export.finished`)

      const exportUuid = await requestExport()
      const message = await nextEvent(events, event => event.event === 'message', 20_000)
      expect(JSON.parse(message.data)).toMatchObject({ topic: `user.${me.uuid}.export.finished`, payload: { type: 'export.succeeded', data: { exportUuid, status: 'succeeded' } } })

      const view = await $fetch<ExportView>(`/api/v1/exports/${exportUuid}`, { headers })
      expect(view).toMatchObject({ uuid: exportUuid, status: 'succeeded', fileName: 'contacts.csv', errorMessage: null })

      const download = await globalThis.fetch(view.downloadUrl!)
      expect(download.headers.get('content-disposition')).toBe('attachment; filename="contacts.csv"')
      const csv = await download.text()
      const lines = csv.split('\r\n')
      expect(lines[0]).toBe('uuid,firstName,lastName,email,phone')
      expect(lines).toContain(`${contacts[0]},"An, ""the"" baker",Peeters,,`)
      // E.164 starts with "+": the formula guard prefixes an apostrophe.
      expect(lines).toContain(`${contacts[1]},Bart,Janssens,,"'+32470123456"`)
    }
    finally {
      controller.abort()
    }
  })

  it('hides an export from other users', async () => {
    const exportUuid = exports[0]!
    const other = { authorization: `Bearer ${await auth.sign(ADMIN_2)}` }

    const response = await fetch(`/api/v1/exports/${exportUuid}`, { headers: other })
    expect(response.status).toBe(404)
    expect((await response.json()).errors[0].code).toBe('export_not_found')
  })

  it('forbids the export without contact.export', async () => {
    const viewer = { authorization: `Bearer ${await auth.sign(USERS.viewer)}` }

    expect((await fetch('/api/v1/contacts/export', { method: 'POST', headers: viewer })).status).toBe(403)
  })

  it('finishes once when the worker is killed mid-job', async () => {
    await worker.stop()
    const slow = await startWorkerProcess({ NUXT_EXPORTS_DELAY_BEFORE_COMMIT_MS: '4000' })
    const exportUuid = await requestExport()

    const active = await waitFor(() => jobState(exportUuid), job => job?.state === 'active', 15_000)
    expect(active?.state).toBe('active')
    await new Promise(resolve => setTimeout(resolve, 1_000))
    await slow.kill()

    worker = await startWorkerProcess()
    const job = await waitFor(() => jobState(exportUuid), value => value?.state === 'completed', 45_000)
    expect(job).toMatchObject({ state: 'completed' })
    expect(job!.retry_count).toBeGreaterThanOrEqual(1)

    expect((await $fetch<ExportView>(`/api/v1/exports/${exportUuid}`, { headers })).status).toBe('succeeded')
    expect((await pool.query('SELECT count(*)::int AS n FROM file WHERE uuid = $1', [exportUuid])).rows[0].n).toBe(1)
    expect((await pool.query(`SELECT count(*)::int AS n FROM domain_event_log WHERE subject_id = $1 AND type = 'export.succeeded'`, [exportUuid])).rows[0].n).toBe(1)
  }, 90_000)
})
