import { z } from 'zod'
import { MimeType } from '@udda/platform/server/lib/files/mime-type'
import { FileUuid } from './file.uuid'

export const FileSchema = z.object({ uuid: FileUuid, name: z.string(), mimeType: MimeType })
export type FileDto = z.infer<typeof FileSchema>

export const PresignedFileSchema = FileSchema.extend({
  url: z.url(),
  blurHash: z.string().nullable(),
  variants: z.array(z.object({ label: z.string(), url: z.url() })),
})
export type PresignedFileDto = z.infer<typeof PresignedFileSchema>

export const MAX_BLUR_HASH_LENGTH = 100
