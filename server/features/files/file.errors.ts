import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'

export class FileNotFoundError extends NotFoundApiError {
  readonly code = 'file_not_found'
  readonly meta = undefined

  constructor(uuid: string) {
    super(`File with uuid ${uuid} not found`)
  }
}
