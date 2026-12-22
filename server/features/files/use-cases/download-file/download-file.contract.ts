import { oc } from '@orpc/contract'
import { z } from 'zod'
import { PresignedFileSchema } from '../../file.schemas'
import { FileUuid } from '../../file.uuid'

export const downloadFileContract = oc
  .route({ method: 'POST', path: '/v1/files/{fileUuid}/download', tags: ['file'], summary: 'Get a presigned download URL' })
  .input(z.object({ fileUuid: FileUuid }))
  .output(PresignedFileSchema)
