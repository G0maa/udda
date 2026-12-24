// Job contract: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { deadLetterQueueName, defineJob } from '../../../../../layers/platform/server/lib/jobs/define'
import { exportContactsJob } from '../../export-contacts.job'

/** Consumes the export job's dead-letter queue: all retries failed. */
export const failContactExportJob = defineJob({
  name: deadLetterQueueName(exportContactsJob.name),
  schema: exportContactsJob.schema,
  queue: { retryLimit: 5, retryDelay: 10 },
  deadLetter: false,
})
