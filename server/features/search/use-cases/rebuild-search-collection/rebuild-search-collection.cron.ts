import { searchRebuildJob } from './rebuild-search-collection.job'

/** The cron's definition (schedule, job, data); the compose service `cron-search-rebuild` is its local stand-in for the Kubernetes CronJob. */
export const rebuildContactsSearchCron = { job: searchRebuildJob, data: { collection: 'contacts' }, schedule: '0 3 * * *' } as const
