import { useEventBus } from '@udda/platform/server/lib/events/bus'
import { integrationEvent } from '@udda/platform/server/lib/events/integration-event'
import { publish } from '@udda/platform/server/lib/realtime/publish'
import { notificationTopics } from '../../../shared/notifications.topics'
import { userNotificationCreated } from '../../notification.events'

/** pg_notify to SSE: IDs only, delivered on commit. */
export function registerSendAppNotificationSubscriber(): void {
  useEventBus().on(userNotificationCreated, async (content, { tx }) => {
    await publish(tx, notificationTopics.created(content.userUuid), integrationEvent(userNotificationCreated.type, userNotificationCreated.version, {
      notificationUuid: content.notificationUuid,
    }))
  })
}
