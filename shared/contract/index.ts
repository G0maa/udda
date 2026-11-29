import { notificationContract } from '@udda/notifications/shared/contract'
import { contactContract } from './contact'
import { exportContract } from './export'
import { fileContract } from './file'
import { meContract } from './me'

export const contract = {
  me: meContract,
  contacts: contactContract,
  files: fileContract,
  exports: exportContract,
  notifications: notificationContract,
}

export type Contract = typeof contract
