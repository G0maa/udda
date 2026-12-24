import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ExportUuid } from '../../export.schemas'

// The CSV is made by a job.
export const requestContactExportContract = oc
  .route({ method: 'POST', path: '/v1/contacts/export', successStatus: 201, tags: ['contact'], summary: 'Export all contacts as CSV (asynchronous)' })
  .output(z.object({ exportUuid: ExportUuid }))
