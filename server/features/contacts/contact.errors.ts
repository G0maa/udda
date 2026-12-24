import { NotFoundApiError } from '~~/layers/platform/server/lib/errors'
import type { ContactUuid } from './contact.schemas'

export class ContactNotFoundError extends NotFoundApiError {
  readonly code = 'contact_not_found'
  readonly meta = undefined

  constructor(uuid: ContactUuid) {
    super(`Contact with uuid ${uuid} not found`)
  }
}
