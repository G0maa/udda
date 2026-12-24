import { oc } from '@orpc/contract'
import { z } from 'zod'
import { FileUuid } from '../../file.schemas'

const MAX_BLUR_HASH_LENGTH = 100

export const confirmFileUploadContract = oc
  .route({ method: 'POST', path: '/v2/files/{fileUuid}/confirm-upload', successStatus: 204, tags: ['file'], summary: 'Confirm a file upload' })
  .input(z.object({ fileUuid: FileUuid, blurHash: z.string().max(MAX_BLUR_HASH_LENGTH).nullable() }))
