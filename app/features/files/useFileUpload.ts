import { useMutation } from '@pinia/colada'
import type { MimeTypeValue } from '~~/layers/platform/server/lib/files/mime-type'

/**
 * Create file → PUT straight to S3 with the announced type → confirm.
 * Returns the uuid to send with the contact.
 */
export function useFileUpload() {
  const { $api } = useNuxtApp()
  return useMutation({
    mutation: async (file: File) => {
      // The API validates the type (400 with its message for types outside the allowed list).
      const created = await $api.files.create({ name: file.name, mimeType: file.type as MimeTypeValue })
      const put = await fetch(created.uploadUrl, { method: 'PUT', body: file, headers: { 'content-type': file.type } })
      if (!put.ok) {
        throw new Error(`Upload failed: ${put.status}`)
      }
      await $api.files.confirmUpload({ fileUuid: created.uuid, blurHash: null })
      return created.uuid
    },
  })
}
