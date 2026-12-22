import { notificationContract } from '@udda/notifications/shared/notifications.contract'
import { contactContract } from '../server/features/contacts/contact.contract'
import { exportContract } from '../server/features/exports/export.contract'
import { fileContract } from '../server/features/files/file.contract'
import { meContract } from '../server/features/me/me.contract'

export * from '../server/features/contacts/contact.schemas'
export * from '../server/features/exports/export.schemas'
export * from '../server/features/files/file.schemas'
export * from '../server/features/me/me.schemas'

export const contract = {
  me: meContract,
  contacts: contactContract,
  files: fileContract,
  exports: exportContract,
  notifications: notificationContract,
}

export type Contract = typeof contract
