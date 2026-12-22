import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = fileURLToPath(new URL('.', import.meta.url))

const exclude = ['**/node_modules/**', 'test/fixtures/**', '.output/**', '.nuxt/**']

export default defineConfig({
  resolve: {
    alias: {
      '~~': root,
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    // Timestamp columns are `timestamp without time zone` holding UTC; node-postgres reads them in the process time zone.
    env: { TZ: 'UTC' },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['**/*.unit.test.ts'],
          exclude,
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          testTimeout: 60_000,
          // One shared database; files reset shared tables, so they run one by one.
          fileParallelism: false,
          include: ['**/*.integration.test.ts'],
          exclude,
          globalSetup: ['test/support/global-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          environment: 'node',
          include: ['**/*.e2e.test.ts'],
          exclude,
          globalSetup: ['test/support/global-setup.ts', 'test/e2e/build-once.ts'],
          testTimeout: 60_000,
          hookTimeout: 300_000,
          fileParallelism: false,
        },
      },
    ],
  },
})
