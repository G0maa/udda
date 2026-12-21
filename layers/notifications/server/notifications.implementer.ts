import { createImplementer } from '@udda/platform/server/lib/api/implement'
import { notificationContract } from '../shared/notifications.contract'

/** The layer implements its own contract; the app mounts the router under `notifications`. */
export const { authed } = createImplementer(notificationContract)
