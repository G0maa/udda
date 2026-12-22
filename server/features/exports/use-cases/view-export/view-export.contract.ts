import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ExportSchema } from '../../export.schemas'

export const viewExportContract = oc
  .route({ method: 'GET', path: '/v1/exports/{uuid}', tags: ['export'], summary: 'View one of my exports' })
  .input(z.object({ uuid: z.uuid() }))
  .output(ExportSchema)
