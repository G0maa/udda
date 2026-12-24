import type { InferContractRouterInputs, InferContractRouterOutputs } from '@orpc/contract'
import { notificationContract } from '@udda/notifications/shared/notifications.contract'
import { contactContract } from '../server/features/contacts/contact.contract'
import { exportContract } from '../server/features/exports/export.contract'
import { fileContract } from '../server/features/files/file.contract'
import { meContract } from '../server/features/me/me.contract'

export const contract = {
  me: meContract,
  contacts: contactContract,
  files: fileContract,
  exports: exportContract,
  notifications: notificationContract,
}

export type Contract = typeof contract
export type ContractInputs = InferContractRouterInputs<Contract>
export type ContractOutputs = InferContractRouterOutputs<Contract>
