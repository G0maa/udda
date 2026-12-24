import { processInboundEventJobHandler } from './use-cases/process-inbound-event/process-inbound-event.job-handler'

export const inboundJobHandlers = [processInboundEventJobHandler]
