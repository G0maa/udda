import { outboundPublishJob } from './outbound-publish.job'
import { useNatsConnection } from '../broker'
import { outboundClient, publishOutbound } from './publisher'
import { defineJobHandler } from '../jobs/worker'

export const outboundPublishJobHandler = defineJobHandler(outboundPublishJob, async (data) => {
  const result = await publishOutbound(outboundClient(await useNatsConnection()), data.subject, data.event)
  console.info(`[outbound] ${data.subject} ${data.event.id} → ${result.duplicate ? 'duplicate' : `seq ${result.seq}`}`)
})
