import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'

export class ExportNotFoundError extends NotFoundApiError {
  readonly code = 'export_not_found'
  readonly meta = undefined

  constructor(uuid: string) {
    super(`Export with uuid ${uuid} not found`)
  }
}
