// Job contract: relative imports only (bundled into cli.mjs).
import { z } from 'zod'
import { defineJob } from '../jobs/define'
import { CloudEventSchema } from './cloud-event'

/**
 * Outbox queue: subscribers enqueue this job in the emitting transaction, the worker
 * publishes after the commit. The event id is fixed at enqueue time, so every retry sends the same
 * `Nats-Msg-Id` and JetStream drops the duplicate (within the stream's duplicate window).
 */
export const outboundPublishJob = defineJob({
  name: 'outbound.publish',
  schema: z.object({ subject: z.string().min(1), event: CloudEventSchema }),
  queue: { policy: 'stately', retryLimit: 10, retryDelay: 2, retryBackoff: true, expireInSeconds: 60 },
  singletonKey: data => `outbound-${data.event.id}`,
})
