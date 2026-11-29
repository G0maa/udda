import type { PgBoss, Queue } from 'pg-boss'
import { deadLetterQueueName, type JobDefinition } from './define'

async function upsertQueue(boss: PgBoss, name: string, options: Omit<Queue, 'name'>): Promise<void> {
  const existing = await boss.getQueue(name)

  if (existing === null) {
    await boss.createQueue(name, options)
    return
  }

  if ((options.policy ?? 'standard') !== existing.policy) {
    throw new Error(`Queue ${name} has policy ${existing.policy}; changing it needs a new queue name`)
  }

  const { policy: _policy, partition: _partition, ...updatable } = options

  // pg-boss rejects an update without properties ("no properties found to update").
  if (Object.keys(updatable).length > 0) {
    await boss.updateQueue(name, updatable)
  }
}

/** Queue definitions are migrations: one queue plus one dead-letter queue per job. */
export async function ensureQueues(boss: PgBoss, jobs: readonly JobDefinition[]): Promise<void> {
  for (const job of jobs) {
    if (job.deadLetter === false) {
      await upsertQueue(boss, job.name, job.queue)
      continue
    }

    const deadLetter = deadLetterQueueName(job.name)

    await upsertQueue(boss, deadLetter, {})
    await upsertQueue(boss, job.name, { ...job.queue, deadLetter })
  }
}
