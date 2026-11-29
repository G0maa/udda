import { oc } from '@orpc/contract'
import { z } from 'zod'

export const contract = {
  whoami: oc.route({ method: 'GET', path: '/v1/whoami' }).output(z.object({ uuid: z.string(), sub: z.string() })),
  ping: oc.route({ method: 'POST', path: '/v1/pings', successStatus: 202 }).output(z.object({ jobId: z.string().nullable() })),
  lastPing: oc.route({ method: 'GET', path: '/v1/pings/last' }).output(z.object({ handledBy: z.string().nullable() })),
}
