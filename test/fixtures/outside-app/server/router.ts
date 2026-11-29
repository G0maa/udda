import { createImplementer } from '@udda/platform/server/lib/api/implement'
import { contract } from '../shared/contract'
import { pingJob } from './jobs'

const { authed } = createImplementer(contract)

export const router = authed.router({
  whoami: authed.whoami.handler(({ context }) => ({ uuid: context.user.uuid, sub: context.user.sub })),
  ping: authed.ping.handler(async ({ context }) => ({ jobId: await enqueue(pingJob, { requestedBy: context.user.sub }) })),
  lastPing: authed.lastPing.handler(async () => ({
    handledBy: (await useStorage('redis').getItem<{ handledBy: string }>('outside:last-ping'))?.handledBy ?? null,
  })),
})
