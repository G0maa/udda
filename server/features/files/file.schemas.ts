import { z } from 'zod'
import { MimeType } from '@udda/platform/server/lib/files/mime-type'

export const FileUuid = z.uuid().brand<'FileUuid'>()
export type FileUuid = z.output<typeof FileUuid>

export const FileSchema = z.object({ uuid: FileUuid, name: z.string(), mimeType: MimeType })
export type FileDto = z.infer<typeof FileSchema>

export const PresignedFileSchema = FileSchema.extend({
  url: z.url(),
  blurHash: z.string().nullable(),
  variants: z.array(z.object({ label: z.string(), url: z.url() })),
})
export type PresignedFileDto = z.infer<typeof PresignedFileSchema>
