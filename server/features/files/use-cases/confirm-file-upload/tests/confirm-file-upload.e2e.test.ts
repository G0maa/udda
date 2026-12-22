import { $fetch } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { type ApiError, useFiles } from '../../../tests/files-e2e-setup'

const app = await useE2eApp()
const { createFile } = useFiles(app)

describe('confirm-file-upload', () => {
  it('confirms an upload', async () => {
    const file = await createFile()

    const put = await fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': 'image/png' } })
    expect(put.status).toBe(200)

    await $fetch(`/api/v2/files/${file.uuid}/confirm-upload`, { method: 'POST', headers: await app.bearer(USERS.admin), body: { blurHash: 'LKO2?U%2Tw=w' } })

    const { rows } = await app.pool.query('SELECT type FROM domain_event_log WHERE subject_id = $1 ORDER BY created_at', [file.uuid])
    expect(rows.map(row => row.type)).toEqual(['file.created', 'file.uploaded'])
  })

  it('answers file_not_found for an unknown file', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000'
    const headers = await app.bearer(USERS.admin)

    const error = await $fetch<never>(`/api/v2/files/${unknown}/confirm-upload`, { method: 'POST', headers, body: { blurHash: null } }).catch((caught: ApiError) => caught)
    expect(error.status).toBe(404)
    expect(error.data.errors[0].code).toBe('file_not_found')
  })
})
