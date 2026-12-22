import { $fetch } from '@nuxt/test-utils/e2e'
import { afterAll } from 'vitest'
import { USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import type { E2eApp } from '~~/test/e2e/use-e2e-app'

export interface ApiError { status: number, data: { errors: [{ code: string }, ...{ code: string }[]] } }

type MimeType = 'image/png' | 'application/pdf'

export function useFiles({ pool, bearer }: E2eApp) {
  const created: string[] = []

  async function createFile(name = 'Avatar.PNG', mimeType: MimeType = 'image/png') {
    const file = await $fetch<{ uuid: string, name: string, mimeType: string, uploadUrl: string }>('/api/v1/files', { method: 'POST', headers: await bearer(USERS.admin), body: { name, mimeType } })
    created.push(file.uuid)
    return file
  }

  async function uploadedFile(name: string, mimeType: MimeType, { confirm = true, blurHash = null }: { confirm?: boolean, blurHash?: string | null } = {}): Promise<string> {
    const file = await createFile(name, mimeType)
    await globalThis.fetch(file.uploadUrl, { method: 'PUT', body: PNG_1PX, headers: { 'content-type': mimeType } })
    if (confirm) {
      await $fetch(`/api/v2/files/${file.uuid}/confirm-upload`, { method: 'POST', headers: await bearer(USERS.admin), body: { blurHash } })
    }
    return file.uuid
  }

  afterAll(async () => {
    await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [created])
    await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [created])
  })

  return { createFile, uploadedFile }
}
