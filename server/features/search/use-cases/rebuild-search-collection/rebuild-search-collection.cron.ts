import { searchRebuildJob } from './rebuild-search-collection.job'

/** Stands in for the Kubernetes CronJob; the compose service `cron-search-rebuild` runs the same `cli.mjs enqueue`. */
export const rebuildContactsSearchCron = { job: searchRebuildJob, data: { collection: 'contacts' }, schedule: '0 3 * * *' } as const
