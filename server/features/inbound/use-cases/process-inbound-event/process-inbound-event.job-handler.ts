import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'
import { useDrizzle } from '../../../../db/drizzle'
import { processInboundEventJob } from '../../process-inbound-event.job'
import { processInboundEvent } from './process-inbound-event.use-case'

export const processInboundEventJobHandler = defineJobHandler(processInboundEventJob, async (data) => {
  const outcome = await processInboundEvent(useDrizzle(), data.inboundEventUuid)
  console.info(`[inbound] ${data.inboundEventUuid}: ${outcome}`)
})
