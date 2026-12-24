// Job contract: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../../../layers/platform/server/lib/jobs/define'

export const processInboundEventJob = defineJob({
  name: 'inbound-event.process',
  schema: z.object({ inboundEventUuid: z.uuid() }),
  queue: {
    retryLimit: 5,
    retryDelay: 5,
    retryBackoff: true,
    heartbeatSeconds: 10,
  },
})
