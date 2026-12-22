import { useEventBus } from '@udda/platform/server/lib/events/bus'
import { enqueue } from '@udda/platform/server/utils/jobs'
import { notificationCreated } from '../../notification.events'
import { createUserNotificationsJob } from './create-user-notifications.job'

/** The fan-out job commits with the notification. */
export function registerCreateUserNotificationsSubscriber(): void {
  useEventBus().on(notificationCreated, async (content, { tx }) => {
    await enqueue(createUserNotificationsJob, { notificationUuid: content.uuid }, { db: tx })
  })
}
