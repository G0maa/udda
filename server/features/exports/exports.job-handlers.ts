import { exportContactsJobHandler } from './use-cases/export-contacts/export-contacts.job-handler'
import { failContactExportJobHandler } from './use-cases/fail-contact-export/fail-contact-export.job-handler'

export const exportJobHandlers = [exportContactsJobHandler, failContactExportJobHandler]
