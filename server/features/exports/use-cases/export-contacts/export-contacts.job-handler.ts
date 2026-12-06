import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { useDrizzle } from '../../../../db/drizzle'
import { exportContactsJob } from '../../export-contacts.job'
import { exportContacts } from './export-contacts.use-case'

export const exportContactsJobHandler = defineJobHandler(exportContactsJob, async (data) => {
  const result = await exportContacts({
    db: useDrizzle(),
    storage: useFileStorage(),
    delayBeforeCommitMs: Number(useRuntimeConfig().exports.delayBeforeCommitMs),
  }, data)
  console.info(`[exports] ${data.exportUuid}: ${result}`)
})
