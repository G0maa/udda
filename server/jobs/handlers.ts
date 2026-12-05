import { notificationJobHandlers } from '@udda/notifications/server/job-handlers'
import { outboundPublishJobHandler } from '~~/layers/platform/server/lib/outbound/outbound-publish.job-handler'
import { searchRebuildJobHandler, searchSyncJobHandler } from '../features/contacts/search/search.job-handlers'
import { exportContactsJobHandler } from '../features/exports/use-cases/export-contacts/export-contacts.job-handler'
import { failContactExportJobHandler } from '../features/exports/use-cases/fail-contact-export/fail-contact-export.job-handler'
import { processInboundEventJobHandler } from '../features/inbound/use-cases/process-inbound-event/process-inbound-event.job-handler'

/** Handlers run only in NUXT_ROLE=worker (server/plugins/jobs.ts). */
export const jobHandlers = [
  searchSyncJobHandler,
  searchRebuildJobHandler,
  exportContactsJobHandler,
  failContactExportJobHandler,
  outboundPublishJobHandler,
  processInboundEventJobHandler,
  ...notificationJobHandlers,
]
