import { createUserNotificationsJobHandler } from './use-cases/create-user-notifications/create-user-notifications.job-handler'

/** Worker role only; the app adds these to its handler list. */
export const notificationJobHandlers = [createUserNotificationsJobHandler]
