import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ExportUuid } from '../../export.schemas'

const ExportStatusSchema = z.enum(['created', 'succeeded', 'failed'])

export const ExportSchema = z.object({
  uuid: ExportUuid,
  status: ExportStatusSchema,
  type: z.enum(['contact_csv']),
  createdAt: z.iso.datetime(),
  fileName: z.string().nullable(),
  /** Presigned, valid for 5 minutes; null until the export succeeded. */
  downloadUrl: z.url().nullable(),
  errorMessage: z.string().nullable(),
})
export type ExportDto = z.infer<typeof ExportSchema>

export const viewExportContract = oc
  .route({ method: 'GET', path: '/v1/exports/{uuid}', tags: ['export'], summary: 'View one of my exports' })
  .input(z.object({ uuid: ExportUuid }))
  .output(ExportSchema)
