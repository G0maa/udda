import { requestContactExportProcedure } from '../exports/use-cases/request-contact-export/request-contact-export.procedure'
import { createContactProcedure } from './use-cases/create-contact/create-contact.procedure'
import { deleteContactProcedure } from './use-cases/delete-contact/delete-contact.procedure'
import { updateContactProcedure } from './use-cases/update-contact/update-contact.procedure'
import { viewContactDetailProcedure } from './use-cases/view-contact-detail/view-contact-detail.procedure'
import { viewContactIndexProcedure } from './use-cases/view-contact-index/view-contact-index.procedure'

export const contactRouter = {
  list: viewContactIndexProcedure,
  create: createContactProcedure,
  get: viewContactDetailProcedure,
  update: updateContactProcedure,
  delete: deleteContactProcedure,
  export: requestContactExportProcedure,
}
