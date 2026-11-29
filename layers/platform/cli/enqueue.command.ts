import { createBoss } from '../server/lib/jobs/boss'
import type { JobDefinition } from '../server/lib/jobs/define'
import { enqueue } from '../server/lib/jobs/enqueue'
import { defineCommand, requireEnv } from './command'

/** Kubernetes CronJob entry point: enqueue and exit; a worker does the work. */
export function enqueueCommand(jobs: readonly JobDefinition[]) {
  return defineCommand({
    description: 'Enqueue a job (CronJob entry point). Exits 0 when a singleton is already queued.',
    usage: 'enqueue <job> [json-data]',
    async run([name, json], { env, log }) {
      const job = jobs.find(candidate => candidate.name === name)

      if (job === undefined) {
        log(`Unknown job "${name ?? ''}". Known jobs: ${jobs.map(candidate => candidate.name).join(', ')}`)
        return 1
      }

      const boss = createBoss({
        connectionString: requireEnv(env, 'NUXT_DATABASE_URL'),
        schema: env.NUXT_JOBS_SCHEMA ?? 'boss',
        applicationName: 'udda-cli',
        max: 1,
        supervise: false,
      })
      await boss.start()

      try {
        const id = await enqueue(boss, job, json === undefined ? {} : JSON.parse(json))
        log(id === null ? `${job.name}: skipped (a singleton is already queued or running)` : `${job.name}: enqueued ${id}`)
        return 0
      }
      finally {
        await boss.stop({ graceful: false, close: true })
      }
    },
  })
}
