import { defineJob } from '@udda/platform/server/lib/jobs/define'
import { z } from 'zod'

export const pingJob = defineJob({ name: 'outside.ping', schema: z.object({ requestedBy: z.string() }), queue: { retryLimit: 1 } })

export const jobs = [pingJob] as const
