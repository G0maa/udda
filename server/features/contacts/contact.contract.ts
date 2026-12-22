import { requestContactExportContract } from '../exports/use-cases/request-contact-export/request-contact-export.contract'
import { createContactContract } from './use-cases/create-contact/create-contact.contract'
import { deleteContactContract } from './use-cases/delete-contact/delete-contact.contract'
import { updateContactContract } from './use-cases/update-contact/update-contact.contract'
import { viewContactDetailContract } from './use-cases/view-contact-detail/view-contact-detail.contract'
import { viewContactIndexContract } from './use-cases/view-contact-index/view-contact-index.contract'

export const contactContract = {
  list: viewContactIndexContract,
  create: createContactContract,
  get: viewContactDetailContract,
  update: updateContactContract,
  delete: deleteContactContract,
  export: requestContactExportContract,
}
