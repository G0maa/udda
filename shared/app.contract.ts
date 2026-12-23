import { notificationContract } from '@udda/notifications/shared/notifications.contract'
import { contactContract } from '../server/features/contacts/contact.contract'
import { exportContract } from '../server/features/exports/export.contract'
import { fileContract } from '../server/features/files/file.contract'
import { meContract } from '../server/features/me/me.contract'

export type { ContactCreateInput } from '../server/features/contacts/use-cases/create-contact/create-contact.contract'
export type { ContactUpdateInput } from '../server/features/contacts/use-cases/update-contact/update-contact.contract'
export type { ContactDetailDto } from '../server/features/contacts/use-cases/view-contact-detail/view-contact-detail.contract'
export type { ContactIndexItemDto } from '../server/features/contacts/use-cases/view-contact-index/view-contact-index.contract'

export const contract = {
  me: meContract,
  contacts: contactContract,
  files: fileContract,
  exports: exportContract,
  notifications: notificationContract,
}

export type Contract = typeof contract
