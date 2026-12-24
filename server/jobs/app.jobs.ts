// Every job contract. Pure: cli.mjs bundles this list for `enqueue` and `migrate`. Relative imports, package names and `#shared` only (esbuild knows no other Nuxt alias).
import { notificationJobs } from '@udda/notifications/server/notifications.jobs'
import { outboundPublishJob } from '../../layers/platform/server/lib/outbound/outbound-publish.job'
import { searchJobs } from '../features/search/search.jobs'
import { exportJobs } from '../features/exports/exports.jobs'
import { inboundJobs } from '../features/inbound/inbound.jobs'

export const jobs = [...searchJobs, ...exportJobs, outboundPublishJob, ...inboundJobs, ...notificationJobs] as const
