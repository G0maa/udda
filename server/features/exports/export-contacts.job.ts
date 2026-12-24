// Job contract: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../layers/platform/server/lib/jobs/define'
import { UserUuid } from '../../../layers/platform/shared/user.uuid'
import { ExportUuid } from './export.schemas'

export const exportContactsJob = defineJob({
  name: 'contacts.export',
  schema: z.object({ exportUuid: ExportUuid, userUuid: UserUuid }),
  queue: {
    policy: 'standard',
    retryLimit: 3,
    retryDelay: 5,
    retryBackoff: true,
    // A killed worker stops sending heartbeats: the job is retried after ~10 s, not after expireInSeconds.
    heartbeatSeconds: 10,
    expireInSeconds: 300,
  },
  // With the `standard` policy pg-boss ignores the key (one job per export anyway).
  singletonKey: data => `export-contacts-${data.exportUuid}`,
})

export type ExportContactsData = z.output<typeof exportContactsJob.schema>
