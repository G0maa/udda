import { viewExportProcedure } from './use-cases/view-export/view-export.procedure'
import { registerNotifyExportSubscriber } from './use-cases/notify-export/notify-export.subscriber'
import { exportContactsJobHandler } from './use-cases/export-contacts/export-contacts.job-handler'
import { failContactExportJobHandler } from './use-cases/fail-contact-export/fail-contact-export.job-handler'

export const exportRouter = {
  get: viewExportProcedure,
}

export function registerExportSubscribers(): void {
  registerNotifyExportSubscriber()
}

export const exportJobHandlers = [exportContactsJobHandler, failContactExportJobHandler]
