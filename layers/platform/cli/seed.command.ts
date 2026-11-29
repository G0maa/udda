import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import pg from 'pg'
import { defineCommand, requireEnv } from './command'

export interface SeedCommandOptions {
  /** SQL file to run; it must be idempotent. */
  file: string
}

export function seedCommand({ file }: SeedCommandOptions) {
  return defineCommand({
    description: 'Load development and test data (idempotent).',
    usage: 'seed',
    async run(_args, { env, log }) {
      const client = new pg.Client({ connectionString: requireEnv(env, 'NUXT_DATABASE_URL'), application_name: 'udda-cli-seed' })
      const sql = await readFile(file, 'utf8')
      await client.connect()

      try {
        await client.query('BEGIN')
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
