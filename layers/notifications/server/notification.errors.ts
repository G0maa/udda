import { NotFoundApiError } from '@udda/platform/server/lib/errors'

export class UserNotificationNotFoundError extends NotFoundApiError {
  readonly code = 'user_notification_not_found'
  readonly meta = undefined

  constructor() {
    super('Notification not found')
  }
}
