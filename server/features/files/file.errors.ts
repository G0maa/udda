import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'
import type { FileUuid } from './file.uuid'

export class FileNotFoundError extends NotFoundApiError {
  readonly code = 'file_not_found'
  readonly meta = undefined

  constructor(uuid: FileUuid) {
    super(`File with uuid ${uuid} not found`)
  }
}
