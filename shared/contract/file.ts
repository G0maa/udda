import { oc } from '@orpc/contract'
import { z } from 'zod'
import { MimeType } from '../../layers/platform/server/lib/files/mime-type'

export const FileSchema = z.object({ uuid: z.uuid(), name: z.string(), mimeType: MimeType })
export type FileDto = z.infer<typeof FileSchema>

export const PresignedFileSchema = FileSchema.extend({
  url: z.url(),
  blurHash: z.string().nullable(),
  variants: z.array(z.object({ label: z.string(), url: z.url() })),
})
export type PresignedFileDto = z.infer<typeof PresignedFileSchema>

export const MAX_BLUR_HASH_LENGTH = 100

export const fileContract = {
  create: oc
    .route({ method: 'POST', path: '/v1/files', successStatus: 201, tags: ['file'], summary: 'Create a file and get an upload URL' })
    .input(z.object({ name: z.string().trim().min(1).transform(name => name.toLowerCase()), mimeType: MimeType }))
    .output(FileSchema.extend({ uploadUrl: z.url() })),
  confirmUpload: oc
    .route({ method: 'POST', path: '/v2/files/{fileUuid}/confirm-upload', successStatus: 204, tags: ['file'], summary: 'Confirm a file upload' })
    .input(z.object({ fileUuid: z.uuid(), blurHash: z.string().max(MAX_BLUR_HASH_LENGTH).nullable() })),
  download: oc
    .route({ method: 'POST', path: '/v1/files/{fileUuid}/download', tags: ['file'], summary: 'Get a presigned download URL' })
    .input(z.object({ fileUuid: z.uuid() }))
    .output(PresignedFileSchema),
}
