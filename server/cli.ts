// cli.mjs: bundled by layers/platform/cli/build.mjs. Relative imports, package names and `#shared` only (esbuild knows no other Nuxt alias).
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { enqueueCommand } from '../layers/platform/cli/enqueue.command'
import { migrateCommand } from '../layers/platform/cli/migrate.command'
import { outboundStreamsStep } from '../layers/platform/cli/outbound.step'
import { runCli } from '../layers/platform/cli/run'
import { seedCommand } from '../layers/platform/cli/seed.command'
import { searchCollectionsStep } from '../layers/platform/cli/search.step'
import { UDDA_EVENTS_STREAM } from '../layers/platform/server/lib/outbound/publisher'
import { contactCollection } from './features/contacts/search/contact.collection'
import { jobs } from './jobs/app.jobs'

// Bundled: .output/cli.mjs next to .output/migrations. In dev: MIGRATIONS_FOLDER=server/db/migrations.
const migrationsFolder = process.env.MIGRATIONS_FOLDER ?? fileURLToPath(new URL('./migrations', import.meta.url))

// Bundled: .output/cli.mjs next to .output/seed. In dev: SEED_FILE=server/db/seed/dev.sql.
const seedFile = process.env.SEED_FILE ?? fileURLToPath(new URL('./seed/dev.sql', import.meta.url))

const code = await runCli({
  enqueue: enqueueCommand(jobs),
  migrate: migrateCommand({
    jobs,
    runMigrations: async (connectionString) => {
      const pool = new pg.Pool({ connectionString, max: 1, application_name: 'udda-cli-migrate' })

      try {
        await migrate(drizzle({ client: pool }), { migrationsFolder })
      }
      finally {
        await pool.end()
      }
    },
    search: searchCollectionsStep([contactCollection]),
    outbound: outboundStreamsStep([UDDA_EVENTS_STREAM]),
  }),
  seed: seedCommand({ file: seedFile, settings: { 'udda.dev_admin_user_id': 'UDDA_DEV_ADMIN_USER_ID' } }),
})

process.exit(code)
