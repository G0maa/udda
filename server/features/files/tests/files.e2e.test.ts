import { $fetch } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_DATABASE_URL, USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import { configureTestEnv } from '~~/test/e2e/fixtures'
import { setupApp } from '~~/test/e2e/setup-app'

interface ApiError { status: number, data: { errors: [{ code: string }, ...{ code: string }[]] } }

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const created: string[] = []
let headers: Record<string, string>

await setupApp()

beforeAll(async () => {
  headers = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
})

afterAll(async () => {
  await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [created])
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [created])
  await pool.end()
  await auth.close()
})

async function createPng() {
  const file = await $fetch<{ uuid: string, name: string, mimeType: string, uploadUrl: string }>('/api/v1/files', { method: 'POST', headers, body: { name: 'Avatar.PNG', mimeType: 'image/png' } })
  created.push(file.uuid)
  return file
}

describe('files', () => {
  it('creates a file with a presigned upload URL', async () => {
    const file = await createPng()

    expect(file.name).toBe('avatar.png')
    expect(new URL(file.uploadUrl).host).toBe(new URL(process.env.NUXT_FILES_ENDPOINT!).host)
    expect(new URL(file.uploadUrl).pathname).toMatch(new RegExp(`/development/${file.uuid}\\.png$`))
  })

  it('uploads, confirms and downloads', async () => {
    const file = await createPng()

    const put = await fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': 'image/png' } })
    expect(put.status).toBe(200)

    await $fetch(`/api/v2/files/${file.uuid}/confirm-upload`, { method: 'POST', headers, body: { blurHash: 'LKO2?U%2Tw=w' } })

    const presigned = await $fetch<{ url: string, blurHash: string, variants: unknown[] }>(`/api/v1/files/${file.uuid}/download`, { method: 'POST', headers })
    expect(presigned).toMatchObject({ blurHash: 'LKO2?U%2Tw=w', variants: [] })
    expect(Buffer.from(await (await fetch(presigned.url)).arrayBuffer())).toEqual(PNG_1PX)

    const { rows } = await pool.query('SELECT type FROM domain_event_log WHERE subject_id = $1 ORDER BY created_at', [file.uuid])
    expect(rows.map(row => row.type)).toEqual(['file.created', 'file.uploaded'])
  })

  it('refuses a PUT with another content type than announced', async () => {
    const file = await createPng()

    const put = await fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': 'image/jpeg' } })
    expect(put.status).toBe(403)
  })

  it('answers file_not_found for an unknown file', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000'

    for (const path of [`/api/v2/files/${unknown}/confirm-upload`, `/api/v1/files/${unknown}/download`]) {
      const error = await $fetch<never>(path, { method: 'POST', headers, body: { blurHash: null } }).catch((caught: ApiError) => caught)
      expect(error.status).toBe(404)
      expect(error.data.errors[0].code).toBe('file_not_found')
    }
  })

  it('lists the three operations in the OpenAPI spec', async () => {
    const spec = await $fetch<{ paths: Record<string, unknown> }>('/api/spec.json')
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(['/v1/files', '/v2/files/{fileUuid}/confirm-upload', '/v1/files/{fileUuid}/download']))
  })

  it('rejects a type outside the allowed list', async () => {
    const error = await $fetch<never>('/api/v1/files', { method: 'POST', headers, body: { name: 'x.svg', mimeType: 'image/svg+xml' } }).catch((caught: ApiError) => caught)
    expect(error.status).toBe(400)
  })
})
