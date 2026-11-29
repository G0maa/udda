import { defineJobHandler } from '@udda/platform/server/lib/jobs/worker'
import { pingJob } from '../jobs'

export default defineNitroPlugin(() => {
  startJobWorkers([
    defineJobHandler(pingJob, async () => {
      await useStorage('redis').setItem('outside:last-ping', { handledBy: useRuntimeConfig().replicaName })
    }),
  ])
})
