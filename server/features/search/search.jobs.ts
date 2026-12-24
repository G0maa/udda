// Job contracts: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { searchRebuildJob } from './use-cases/rebuild-search-collection/rebuild-search-collection.job'
import { searchSyncJob } from './use-cases/sync-search-collection/sync-search-collection.job'

export { SEARCH_SYNC_DELAY_SECONDS, searchSyncJob } from './use-cases/sync-search-collection/sync-search-collection.job'
export { searchRebuildJob }

export const searchJobs = [searchSyncJob, searchRebuildJob] as const
