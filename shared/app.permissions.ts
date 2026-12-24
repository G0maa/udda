import { NOTIFICATION_PERMISSIONS } from '@udda/notifications/shared/notifications.permissions'

export const PERMISSIONS = {
  ...NOTIFICATION_PERMISSIONS,
  CONTACT_READ: 'contact.read',
  CONTACT_CREATE: 'contact.create',
  CONTACT_UPDATE: 'contact.update',
  CONTACT_DELETE: 'contact.delete',
  CONTACT_EXPORT: 'contact.export',
  FILE_READ: 'file.read',
  FILE_CREATE: 'file.create',
} as const
