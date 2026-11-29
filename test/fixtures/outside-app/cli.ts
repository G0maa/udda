import { enqueueCommand } from '@udda/platform/cli/enqueue.command'
import { migrateCommand } from '@udda/platform/cli/migrate.command'
import { runCli } from '@udda/platform/cli/run'
import { jobs } from './server/jobs'

// No ORM in this app: migrate installs only the pg-boss schema, the queues and the inbox.
process.exit(await runCli({ enqueue: enqueueCommand(jobs), migrate: migrateCommand({ jobs, runMigrations: async () => {} }) }))
