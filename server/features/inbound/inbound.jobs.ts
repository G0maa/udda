// Job contracts: relative imports, package names and `#shared` only (bundled into cli.mjs).
import { processInboundEventJob } from './process-inbound-event.job'

export const inboundJobs = [processInboundEventJob] as const
