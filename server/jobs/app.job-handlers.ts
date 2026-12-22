import { notificationJobHandlers } from '@udda/notifications/server/notifications.job-handlers'
import { outboundPublishJobHandler } from '~~/layers/platform/server/lib/outbound/outbound-publish.job-handler'
import { searchJobHandlers } from '../features/search/search.job-handlers'
import { exportJobHandlers } from '../features/exports/exports.job-handlers'
import { inboundJobHandlers } from '../features/inbound/inbound.job-handlers'

/** Handlers run only in NUXT_ROLE=worker (server/plugins/jobs.ts). */
export const jobHandlers = [
  ...searchJobHandlers,
  ...exportJobHandlers,
  outboundPublishJobHandler,
  ...inboundJobHandlers,
  ...notificationJobHandlers,
]
