import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { useDrizzle } from '../../../../db/drizzle'
import { exportContactsJob } from '../../export-contacts.job'
import type { ExportUuid } from '../../export.schemas'
import { failContactExportJob } from './fail-contact-export.job'
import { failContactExport } from './fail-contact-export.use-case'

/** The dead-letter copy carries the data only: the last error is the failed job's pg-boss output. */
async function lastError(exportUuid: ExportUuid): Promise<string> {
  const { rows } = await usePg().query<{ message: string | null }>(
    `SELECT output->>'message' AS message FROM ${useRuntimeConfig().jobs.schema}.job
     WHERE name = $1 AND state = 'failed' AND data->>'exportUuid' = $2 ORDER BY completed_on DESC LIMIT 1`,
    [exportContactsJob.name, exportUuid],
  )
  return rows[0]?.message ?? 'Export failed'
}

export const failContactExportJobHandler = defineJobHandler(failContactExportJob, async (data) => {
  const result = await failContactExport(useDrizzle(), data, await lastError(data.exportUuid))
  console.info(`[exports] ${data.exportUuid}: ${result}`)
})
