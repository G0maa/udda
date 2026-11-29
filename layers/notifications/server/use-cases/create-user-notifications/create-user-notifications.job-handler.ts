import { defineJobHandler } from '@udda/platform/server/lib/jobs/worker'
import { createUserNotificationsJob } from './create-user-notifications.job'
import { createUserNotifications } from './create-user-notifications.use-case'

export const createUserNotificationsJobHandler = defineJobHandler(createUserNotificationsJob, async (data) => {
  const { created } = await createUserNotifications(data.notificationUuid)
  console.info(`[notifications] ${data.notificationUuid}: ${created} user notifications`)
})
