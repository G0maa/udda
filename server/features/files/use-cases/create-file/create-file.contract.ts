import { oc } from '@orpc/contract'
import { z } from 'zod'
import { MimeType } from '@udda/platform/server/lib/files/mime-type'
import { FileSchema } from '../../file.schemas'

export const createFileContract = oc
  .route({ method: 'POST', path: '/v1/files', successStatus: 201, tags: ['file'], summary: 'Create a file and get an upload URL' })
  .input(z.object({ name: z.string().trim().min(1).transform(name => name.toLowerCase()), mimeType: MimeType }))
  .output(FileSchema.extend({ uploadUrl: z.url() }))
