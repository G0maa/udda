// Every job contract. Pure: cli.mjs bundles this list for `enqueue` and `migrate`. Relative imports and package names only (esbuild does not know Nuxt aliases).
import { notificationJobs } from '@udda/notifications/server/jobs'
import { outboundPublishJob } from '../../layers/platform/server/lib/outbound/outbound-publish.job'
import { searchReindexJob } from '../features/contacts/search/search-reindex.job'
import { searchSyncJob } from '../features/contacts/search/search-sync.job'
import { exportContactsJob } from '../features/exports/use-cases/export-contacts/export-contacts.job'
import { failContactExportJob } from '../features/exports/use-cases/fail-contact-export/fail-contact-export.job'
import { processInboundEventJob } from '../features/inbound/use-cases/process-inbound-event/process-inbound-event.job'

export const jobs = [searchSyncJob, searchReindexJob, exportContactsJob, failContactExportJob, outboundPublishJob, processInboundEventJob, ...notificationJobs] as const
