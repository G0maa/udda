import { seedCommand } from '../../layers/platform/cli/seed.command'
import { TEST_DATABASE_URL } from './env'

export default async function setup(): Promise<void> {
  try {
    await seedCommand({ file: 'server/db/seed/dev.sql' }).run([], { env: { NUXT_DATABASE_URL: TEST_DATABASE_URL }, log: () => {} })
  }
  catch (error) {
    if ((error as { code?: string }).code === '42P01') {
      throw new Error('Test database is not migrated: run pnpm cli:dev migrate', { cause: error })
    }
    throw error
  }
}
