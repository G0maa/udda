import { describe, expect, it } from 'vitest'
import { deadLetterQueueName } from '../../../layers/platform/server/lib/jobs/define'
import { jobs } from '../app.jobs'

describe('job list', () => {
  it('keeps every job name across the refactor', () => {
    expect(jobs.map(job => job.name).sort()).toEqual([
      'contacts.export', deadLetterQueueName('contacts.export'), 'inbound-event.process', 'notifications.create-user-notifications',
      'outbound.publish', 'search.rebuild', 'search.sync',
    ].sort())
  })
})
