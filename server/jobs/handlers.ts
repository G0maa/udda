import { notificationJobHandlers } from '@udda/notifications/server/job-handlers'
import { outboundPublishJobHandler } from '../features/contacts/integration/outbound-publish.job-handler'
import { searchReindexJobHandler, searchSyncJobHandler } from '../features/contacts/search/search.job-handlers'
import { exportContactsJobHandler } from '../features/exports/use-cases/export-contacts/export-contacts.job-handler'
import { failContactExportJobHandler } from '../features/exports/use-cases/fail-contact-export/fail-contact-export.job-handler'
import { processInboundEventJobHandler } from '../features/inbound/use-cases/process-inbound-event/process-inbound-event.job-handler'

/** Handlers run only in NUXT_ROLE=worker (server/plugins/jobs.ts). */
export const jobHandlers = [
  searchSyncJobHandler,
  searchReindexJobHandler,
  exportContactsJobHandler,
  failContactExportJobHandler,
  outboundPublishJobHandler,
  processInboundEventJobHandler,
  ...notificationJobHandlers,
]
