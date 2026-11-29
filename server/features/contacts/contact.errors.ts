import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'

export class ContactNotFoundError extends NotFoundApiError {
  readonly code = 'contact_not_found'
  readonly meta = undefined

  constructor(uuid: string) {
    super(`Contact with uuid ${uuid} not found`)
  }
}
