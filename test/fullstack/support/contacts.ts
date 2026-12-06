import { type APIRequestContext, request } from '@playwright/test'
import pg from 'pg'
import { deleteContacts } from '../../support/contacts'
import { ADMIN, BASE_URL } from './env'

const empty = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }

/** A cookie session for the API (test login); mutations need the Origin header (CSRF check). */
export async function adminApi(): Promise<APIRequestContext> {
  const api = await request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: { origin: BASE_URL } })
  const response = await api.post('/auth/test-login', { data: ADMIN })
  if (response.status() !== 204) throw new Error(`test-login → ${response.status()}`)
  return api
}

export async function createContact(api: APIRequestContext, fields: Record<string, unknown>): Promise<string> {
  const response = await api.post('/api/v1/contacts', { data: { ...empty, ...fields } })
  if (response.status() !== 201) throw new Error(`create contact → ${response.status()} ${await response.text()}`)
  return (await response.json()).uuid
}

/** The list reads Typesense, updated by a job ~3 s after the commit. */
export async function waitForSearch(api: APIRequestContext, term: string, count: number, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const { meta } = await (await api.get(`/api/v1/contacts?search=${encodeURIComponent(term)}`)).json()
    if (meta.total === count) return
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error(`search "${term}" did not reach ${count} results`)
}

export async function contactUuidsByLastName(lastName: string): Promise<string[]> {
  const pool = new pg.Pool({ connectionString: 'postgres://postgres:password@localhost:55432/udda' })
  try {
    return (await pool.query('SELECT uuid FROM contact WHERE last_name = $1', [lastName])).rows.map(row => row.uuid)
  }
  finally {
    await pool.end()
  }
}

/** Rows, their events and their search documents (soft-deleted rows too). */
export async function removeContacts(uuids: string[]): Promise<void> {
  const pool = new pg.Pool({ connectionString: 'postgres://postgres:password@localhost:55432/udda' })
  try {
    await deleteContacts(pool, uuids)
  }
  finally {
    await pool.end()
  }
}

export const uniqueToken = (prefix: string): string => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Export rows, their file rows (same uuid), events, jobs and the CSV objects in object storage. */
export async function removeExports(uuids: string[]): Promise<void> {
  const { createFileStorage } = await import('../../../layers/platform/server/lib/files/storage')
  const { TEST_FILE_STORAGE } = await import('../../support/files')
  const storage = createFileStorage(TEST_FILE_STORAGE)
  const pool = new pg.Pool({ connectionString: 'postgres://postgres:password@localhost:55432/udda' })
  try {
    await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [uuids])
    await pool.query('DELETE FROM export WHERE uuid = ANY($1)', [uuids])
    await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [uuids])
    await pool.query(`DELETE FROM boss.job WHERE name LIKE 'contacts.export%' AND data->>'exportUuid' = ANY($1)`, [uuids])
    for (const uuid of uuids) {
      await storage.delete(`exports/${uuid}.csv`).catch(() => {})
    }
  }
  finally {
    await pool.end()
  }
}
