// Job contract: relative imports and package names only (bundled into cli.mjs).
import { defineJob } from '@udda/platform/server/lib/jobs/define'
import { z } from 'zod'
import { NotificationUuid } from '../../../shared/notification.schemas'

export const createUserNotificationsJob = defineJob({
  name: 'notifications.create-user-notifications',
  schema: z.object({ notificationUuid: NotificationUuid }),
  queue: {
    retryLimit: 5,
    retryDelay: 5,
    retryBackoff: true,
    heartbeatSeconds: 10,
  },
})
