import { $fetch } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { type ApiError, useFiles } from '../../../tests/files-e2e-setup'

const app = await useE2eApp()
const { uploadedFile } = useFiles(app)

describe('download-file', () => {
  it('downloads the uploaded bytes with the blur hash', async () => {
    const uuid = await uploadedFile('Avatar.PNG', 'image/png', { blurHash: 'LKO2?U%2Tw=w' })

    const presigned = await $fetch<{ url: string, blurHash: string, variants: unknown[] }>(`/api/v1/files/${uuid}/download`, { method: 'POST', headers: await app.bearer(USERS.admin) })
    expect(presigned).toMatchObject({ blurHash: 'LKO2?U%2Tw=w', variants: [] })
    expect(Buffer.from(await (await fetch(presigned.url)).arrayBuffer())).toEqual(PNG_1PX)
  })

  it('answers file_not_found for an unknown file', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000'
    const headers = await app.bearer(USERS.admin)

    const error = await $fetch<never>(`/api/v1/files/${unknown}/download`, { method: 'POST', headers, body: { blurHash: null } }).catch((caught: ApiError) => caught)
    expect(error.status).toBe(404)
    expect(error.data.errors[0].code).toBe('file_not_found')
  })
})
