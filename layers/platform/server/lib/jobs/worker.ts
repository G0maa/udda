import type { PgBoss } from 'pg-boss'
import type { z } from 'zod'
import type { JobDefinition } from './define'

export interface JobContext {
  jobId: string
  /** Aborted when the job expires or the worker stops. */
  signal: AbortSignal
}

export interface JobHandler<TJob extends JobDefinition = JobDefinition> {
  job: TJob
  // Method syntax: handlers for different jobs fit in one JobHandler[] list.
  handle(data: z.output<TJob['schema']>, context: JobContext): Promise<void>
}

export function defineJobHandler<TJob extends JobDefinition>(job: TJob, handle: JobHandler<TJob>['handle']): JobHandler<TJob> {
  return { job, handle }
}

export interface WorkerOptions {
  queues: readonly string[]
  concurrency: number
  pollingIntervalSeconds: number
}

export async function startWorkers(boss: PgBoss, handlers: readonly JobHandler[], options: WorkerOptions): Promise<string[]> {
  const missing = options.queues.filter(queue => !handlers.some(handler => handler.job.name === queue))

  if (missing.length > 0) {
    throw new Error(`No handler for queue(s): ${missing.join(', ')}`)
  }

  const ids: string[] = []

  for (const handler of handlers.filter(candidate => options.queues.includes(candidate.job.name))) {
    ids.push(await boss.work<object>(
      handler.job.name,
      { localConcurrency: options.concurrency, batchSize: 1, pollingIntervalSeconds: options.pollingIntervalSeconds },
      async ([job]) => {
        await handler.handle(handler.job.schema.parse(job!.data), { jobId: job!.id, signal: job!.signal })
      },
    ))
  }

  return ids
}
