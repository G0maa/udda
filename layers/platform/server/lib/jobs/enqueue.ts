import type { PgBoss, SendOptions } from 'pg-boss'
import type { z } from 'zod'
import type { SqlExecutor } from '../sql'
import type { JobDefinition } from './define'

export interface EnqueueOptions {
  /** The caller's transaction: the job exists only if the transaction commits. */
  db?: SqlExecutor
  singletonKey?: string
  startAfter?: number | Date
}

/** Returns the job id, or null when the queue policy dropped it as a duplicate singleton. */
export async function enqueue<TJob extends JobDefinition>(
  boss: PgBoss,
  job: TJob,
  data: z.input<TJob['schema']>,
  options: EnqueueOptions = {},
): Promise<string | null> {
  const payload = job.schema.parse(data) as z.output<TJob['schema']>
  const singletonKey = options.singletonKey ?? job.singletonKey?.(payload)
  const sendOptions: SendOptions = {}

  if (singletonKey !== undefined) {
    sendOptions.singletonKey = singletonKey
  }

  if (options.startAfter !== undefined) {
    sendOptions.startAfter = options.startAfter
  }

  if (options.db !== undefined) {
    sendOptions.db = options.db
  }

  return boss.send(job.name, payload as object, sendOptions)
}
