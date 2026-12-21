import { notificationContract } from '@udda/notifications/shared/contract'
import { contactContract } from './contact'
import { exportContract } from '~~/server/features/exports/export.contract'
import { fileContract } from '~~/server/features/files/file.contract'
import { meContract } from '~~/server/features/me/me.contract'

export const contract = {
  me: meContract,
  contacts: contactContract,
  files: fileContract,
  exports: exportContract,
  notifications: notificationContract,
}

export type Contract = typeof contract
