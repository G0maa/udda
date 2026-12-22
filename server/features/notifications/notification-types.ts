import type { NotificationTypeConfig } from '@udda/notifications/server/notifications.config'

type NotificationType = 'user.created' | 'system.test-notification' | 'partner.contact.created'

export const notificationTypes: Record<NotificationType, NotificationTypeConfig> = {
  'user.created': { message: () => 'A new user was created' },
  'system.test-notification': { message: meta => String(meta.message ?? '') },
  'partner.contact.created': { message: meta => `Partner added contact ${String(meta.name ?? '')}` },
}
