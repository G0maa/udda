import { z } from 'zod'

export const ExportStatusSchema = z.enum(['created', 'succeeded', 'failed'])

export const ExportSchema = z.object({
  uuid: z.uuid(),
  status: ExportStatusSchema,
  type: z.enum(['contact_csv']),
  createdAt: z.iso.datetime(),
  fileName: z.string().nullable(),
  /** Presigned, valid for 5 minutes; null until the export succeeded. */
  downloadUrl: z.url().nullable(),
  errorMessage: z.string().nullable(),
})
export type ExportDto = z.infer<typeof ExportSchema>
