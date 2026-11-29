import { outboundPublishJob } from '~~/layers/platform/server/lib/outbound/outbound-publish.job'
import { useNatsConnection } from '~~/layers/platform/server/lib/broker'
import { outboundClient, publishOutbound } from '~~/layers/platform/server/lib/outbound/publisher'
import { defineJobHandler } from '~~/layers/platform/server/lib/jobs/worker'

export const outboundPublishJobHandler = defineJobHandler(outboundPublishJob, async (data) => {
  const result = await publishOutbound(outboundClient(await useNatsConnection()), data.subject, data.event)
  console.info(`[outbound] ${data.subject} ${data.event.id} → ${result.duplicate ? 'duplicate' : `seq ${result.seq}`}`)
})
