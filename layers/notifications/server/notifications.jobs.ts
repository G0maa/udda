// Every job contract of the layer. Pure: the app's cli.mjs bundles this list for `migrate` and `enqueue`.
import { createUserNotificationsJob } from './use-cases/create-user-notifications/create-user-notifications.job'

export const notificationJobs = [createUserNotificationsJob] as const
