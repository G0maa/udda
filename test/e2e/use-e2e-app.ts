import pg from 'pg'
import { afterAll } from 'vitest'
import { TEST_DATABASE_URL } from '../support/env'
import { configureTestEnv } from './fixtures'
import { setupApp } from './setup-app'

/**
 * Boots the app for one e2e file. `afterAll` hooks run in reverse order, so cleanup registered after this call still
 * has the pool.
 */
export async function useE2eApp() {
  const auth = await configureTestEnv()
  const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })

  await setupApp()

  afterAll(async () => {
    await pool.end()
    await auth.close()
  })

  return {
    pool,
    bearer: async (user: { sub: string, email: string }): Promise<Record<string, string>> => ({ authorization: `Bearer ${await auth.sign(user)}` }),
  }
}

export type E2eApp = Awaited<ReturnType<typeof useE2eApp>>
