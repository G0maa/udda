// Job contracts: relative imports and package names only (bundled into cli.mjs).
import { processInboundEventJob } from './use-cases/process-inbound-event/process-inbound-event.job'

export const inboundJobs = [processInboundEventJob] as const
