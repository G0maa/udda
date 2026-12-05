import type { QueuePolicy } from 'pg-boss'
import type { z } from 'zod'

export interface JobQueueOptions {
  /** `stately`: per singleton key at most one job per state (one queued, one running); `exclusive`: one job per key until it completes. With `standard`, singletonKey does nothing. */
  policy?: QueuePolicy
  retryLimit?: number
  retryDelay?: number
  retryBackoff?: boolean
  expireInSeconds?: number
  /** A worker that stops sending heartbeats (killed) gets its job retried after this many seconds (>= 10). */
  heartbeatSeconds?: number
}

/** A job contract: pure (no Nitro imports), so the CLI bundle can enqueue and migrate it. */
export interface JobDefinition<TName extends string = string, TSchema extends z.ZodType = z.ZodType> {
  name: TName
  schema: TSchema
  queue: JobQueueOptions
  singletonKey?: (data: z.output<TSchema>) => string
  /** Create a `<name>.dead` queue for exhausted jobs. Default true; false for jobs that consume a dead-letter queue. */
  deadLetter?: boolean
}

export function defineJob<TName extends string, TSchema extends z.ZodType>(
  definition: JobDefinition<TName, TSchema>,
): JobDefinition<TName, TSchema> {
  return definition
}

export function deadLetterQueueName(name: string): string {
  return `${name}.dead`
}
