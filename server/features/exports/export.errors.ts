import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'
import type { ExportUuid } from './export.schemas'

export class ExportNotFoundError extends NotFoundApiError {
  readonly code = 'export_not_found'
  readonly meta = undefined

  constructor(uuid: ExportUuid) {
    super(`Export with uuid ${uuid} not found`)
  }
}
