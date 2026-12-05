import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import pg from 'pg'
import { defineCommand, requireEnv } from './command'

export interface SeedCommandOptions {
  /** SQL file to run; it must be idempotent. */
  file: string
  /** Postgres setting name → env var name; set for the seed transaction when the env var is non-empty, read in SQL with `current_setting(name, true)`. */
  settings?: Record<string, string>
}

export function seedCommand({ file, settings = {} }: SeedCommandOptions) {
  return defineCommand({
    description: 'Load development and test data (idempotent).',
    usage: 'seed',
    async run(_args, { env, log }) {
      const client = new pg.Client({ connectionString: requireEnv(env, 'NUXT_DATABASE_URL'), application_name: 'udda-cli-seed' })
      const sql = await readFile(file, 'utf8')
      await client.connect()

      try {
        await client.query('BEGIN')

        for (const [name, envVar] of Object.entries(settings)) {
          const value = env[envVar]

          if (value) {
            await client.query('SELECT set_config($1, $2, true)', [name, value])
          }
        }

        await client.query(sql)
        await client.query('COMMIT')
      }
      catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      }
      finally {
        await client.end()
      }

      log(`seed: ${basename(file)}`)
      return 0
    },
  })
}
