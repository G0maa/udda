import { type InboundEvent, type InboundVia, receiveInboundEvent as receive, type ReceiveResult } from '~~/layers/platform/server/lib/inbound/inbox'
import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { processInboundEventJob } from '../process-inbound-event/process-inbound-event.job'

/** Shared by the webhook (web role) and the JetStream consumer (consumer role): inbox row + job, one transaction. */
export async function receiveInboundEvent(db: DrizzleDb, event: InboundEvent, via: InboundVia): Promise<ReceiveResult> {
  return db.transaction(async (tx) => {
    const executor = toSqlExecutor(tx)

    return receive(executor, event, via, async (inboundEventUuid) => {
      await enqueue(processInboundEventJob, { inboundEventUuid }, { db: executor })
    })
  })
}
