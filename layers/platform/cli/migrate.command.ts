import pg from 'pg'
import { installInboxSchema } from '../server/lib/inbound/inbox'
import { createBoss, installBossSchema } from '../server/lib/jobs/boss'
import type { JobDefinition } from '../server/lib/jobs/define'
import { ensureQueues } from '../server/lib/jobs/queues'
import { executorFor } from '../server/lib/sql'
import { defineCommand, requireEnv } from './command'

/** Any constant: concurrent `migrate` runs wait for each other. */
const MIGRATION_LOCK_ID = 7_311_202_610

/** An optional `migrate` step the app adds; it returns its log line. Optional peers (`typesense`, `@nats-io/*`) stay out of the CLI bundle unless the app passes one. */
export type MigrateStep = (env: NodeJS.ProcessEnv) => Promise<string>

export interface MigrateCommandOptions {
  jobs: readonly JobDefinition[]
  /** The app's ORM migrations (the platform stays ORM-agnostic). */
  runMigrations: (connectionString: string) => Promise<void>
  /** Typesense collections, from `searchCollectionsStep` (`cli/search.step.ts`; needs NUXT_SEARCH_URL). */
  search?: MigrateStep
  /** JetStream streams for events sent to other services, from `outboundStreamsStep` (`cli/outbound.step.ts`; needs NUXT_NATS_URL). */
  outbound?: MigrateStep
}

/** One-off Kubernetes Job: ORM migrations, pg-boss schema and queues, search collections, outbound streams. Never on app startup. */
export function migrateCommand(options: MigrateCommandOptions) {
  return defineCommand({
    description: 'Run database migrations, install the pg-boss schema, create the queues, the inbound-event inbox and the search collections.',
    usage: 'migrate',
    async run(_args, { env, log }) {
      const connectionString = requireEnv(env, 'NUXT_DATABASE_URL')
      const schema = env.NUXT_JOBS_SCHEMA ?? 'boss'
      const lock = new pg.Client({ connectionString, application_name: 'udda-cli-migrate' })
      await lock.connect()

      try {
        await lock.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID])
        await options.runMigrations(connectionString)
        log('database: migrated')

        await installBossSchema(connectionString, schema)
        const boss = await createBoss({ connectionString, schema, applicationName: 'udda-cli-migrate', max: 1, supervise: false }).start()

        try {
          await ensureQueues(boss, options.jobs)
        }
        finally {
          await boss.stop({ graceful: false, close: true })
        }

        log(`jobs: schema ${schema}, ${options.jobs.length} queues`)

        await installInboxSchema(executorFor(lock))
        log('inbox: platform.inbound_event')

        if (options.search !== undefined) {
          log(await options.search(env))
        }

        if (options.outbound !== undefined) {
          log(await options.outbound(env))
        }
        return 0
      }
      finally {
        await lock.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]).catch(() => {})
        await lock.end()
      }
    },
  })
}
