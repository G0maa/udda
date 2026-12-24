import { notificationJobHandlers } from '@udda/notifications/server/notifications.registry'
import { outboundPublishJobHandler } from '~~/layers/platform/server/lib/outbound/outbound-publish.job-handler'
import { searchJobHandlers } from '../features/search/search.registry'
import { exportJobHandlers } from '../features/exports/exports.registry'
import { inboundJobHandlers } from '../features/inbound/inbound.registry'

/** Handlers run only in NUXT_ROLE=worker (server/plugins/jobs.ts). */
export const jobHandlers = [
  ...searchJobHandlers,
  ...exportJobHandlers,
  outboundPublishJobHandler,
  ...inboundJobHandlers,
  ...notificationJobHandlers,
]
