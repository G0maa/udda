import { $fetch } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { type ApiError, useFiles } from '../../../tests/files-e2e-setup'

const app = await useE2eApp()
const { createFile } = useFiles(app)

describe('create-file', () => {
  it('creates a file with a presigned upload URL', async () => {
    const file = await createFile()

    expect(file.name).toBe('avatar.png')
    expect(new URL(file.uploadUrl).host).toBe(new URL(process.env.NUXT_FILES_ENDPOINT!).host)
    expect(new URL(file.uploadUrl).pathname).toMatch(new RegExp(`/development/${file.uuid}\\.png$`))
  })

  it('refuses a PUT with another content type than announced', async () => {
    const file = await createFile()

    const put = await fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': 'image/jpeg' } })
    expect(put.status).toBe(403)
  })

  it('rejects a type outside the allowed list', async () => {
    const headers = await app.bearer(USERS.admin)
    const error = await $fetch<never>('/api/v1/files', { method: 'POST', headers, body: { name: 'x.svg', mimeType: 'image/svg+xml' } }).catch((caught: ApiError) => caught)
    expect(error.status).toBe(400)
  })
})
