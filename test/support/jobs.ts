import pg from 'pg'
import { installInboxSchema } from '../../layers/platform/server/lib/inbound/inbox'
import { createBoss, installBossSchema } from '../../layers/platform/server/lib/jobs/boss'
import { ensureQueues } from '../../layers/platform/server/lib/jobs/queues'
import { connect } from '@nats-io/transport-node'
import { ensureOutboundStream, UDDA_EVENTS_STREAM } from '../../layers/platform/server/lib/outbound/publisher'
import { ensureCollection } from '../../layers/platform/server/lib/search/reindex'
import { executorFor } from '../../layers/platform/server/lib/sql'
import { contactCollection } from '../../server/features/contacts/search/contact.collection'
import { searchClient } from './contacts'
import { jobs } from '../../server/jobs/app.jobs'
import { TEST_DATABASE_URL } from './env'

/** What `cli.mjs migrate` does for pg-boss, the inbox, the search collections and the outbound stream, for test databases. */
export async function prepareJobInfrastructure(url: string = TEST_DATABASE_URL): Promise<void> {
  await installBossSchema(url, 'boss')
  const boss = await createBoss({ connectionString: url, schema: 'boss', applicationName: 'udda-test-setup', max: 1, supervise: false }).start()

  try {
    await ensureQueues(boss, jobs)
  }
  finally {
    await boss.stop({ graceful: false, close: true })
  }

  const pool = new pg.Pool({ connectionString: url, max: 1 })

  try {
    await installInboxSchema(executorFor(pool))
  }
  finally {
    await pool.end()
  }

  await ensureCollection(searchClient, contactCollection)

  const nc = await connect({ servers: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222' })
  try {
    await ensureOutboundStream(nc, UDDA_EVENTS_STREAM)
  }
  finally {
    await nc.drain()
  }
}
