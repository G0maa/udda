import { searchRebuildJobHandler } from './use-cases/rebuild-search-collection/rebuild-search-collection.job-handler'
import { searchSyncJobHandler } from './use-cases/sync-search-collection/sync-search-collection.job-handler'

export const searchJobHandlers = [searchSyncJobHandler, searchRebuildJobHandler]
