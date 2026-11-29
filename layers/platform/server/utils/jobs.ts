import type { PgBoss } from 'pg-boss'
import type { z } from 'zod'
import { createBoss } from '../lib/jobs/boss'
import type { JobDefinition } from '../lib/jobs/define'
import { enqueue as enqueueWith, type EnqueueOptions } from '../lib/jobs/enqueue'
import { type JobHandler, startWorkers } from '../lib/jobs/worker'
import { parseRole } from '../lib/role'

let boss: Promise<PgBoss> | undefined

export function useBoss(): Promise<PgBoss> {
  if (boss === undefined) {
    const config = useRuntimeConfig()
    const role = parseRole(config.role)

    boss = createBoss({
      connectionString: config.databaseUrl,
      schema: config.jobs.schema,
      applicationName: `udda-${role}-boss`,
      max: Number(config.jobs.poolSize),
      supervise: role === 'worker',
    }).start()
  }

  return boss
}

export async function enqueue<TJob extends JobDefinition>(job: TJob, data: z.input<TJob['schema']>, options?: EnqueueOptions): Promise<string | null> {
  return enqueueWith(await useBoss(), job, data, options)
}

export async function closeBoss(): Promise<void> {
  if (boss === undefined) {
    return
  }

  const instance = await boss
  boss = undefined
  // Graceful: active jobs may finish (Kubernetes sends SIGTERM, then waits terminationGracePeriodSeconds).
  await instance.stop({ graceful: true, timeout: 20_000 })
}

/** Worker role only: consumes NUXT_JOBS_QUEUES (comma-separated), or every handler's queue when empty. */
export function startJobWorkers(handlers: readonly JobHandler[]): void {
  const config = useRuntimeConfig()

  if (parseRole(config.role) !== 'worker') {
    return
  }

  const configured = String(config.jobs.queues).split(',').map(queue => queue.trim()).filter(queue => queue !== '')
  const queues = configured.length > 0 ? configured : handlers.map(handler => handler.job.name)

  useBoss()
    .then(instance => startWorkers(instance, handlers, { queues, concurrency: Number(config.jobs.concurrency), pollingIntervalSeconds: 1 }))
    .then(() => console.info(`[jobs] worker consuming: ${queues.join(', ')}`))
    .catch((error) => {
      console.error('[jobs] worker failed to start', error)
      process.exit(1)
    })
}
