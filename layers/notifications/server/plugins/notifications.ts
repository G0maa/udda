import { addRealtimeTopics } from '@udda/platform/server/lib/realtime/topics'
import { hasAnyPermission } from '@udda/platform/shared/utils/permissions'
import { NOTIFICATION_PERMISSIONS } from '../../shared/notifications.permissions'
import { notificationTopics } from '../../shared/notifications.topics'
import { registerNotificationSubscribers } from '../notifications.registry'

/** What the layer wires itself: its subscribers on the process bus and its realtime topic. */
export default defineNitroPlugin(() => {
  registerNotificationSubscribers()
  addRealtimeTopics(user => (hasAnyPermission(user.permissions, [NOTIFICATION_PERMISSIONS.NOTIFICATION_READ_OWN]) ? [notificationTopics.created(user.uuid)] : []))
})
