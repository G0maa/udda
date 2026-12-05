import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = fileURLToPath(new URL('.', import.meta.url))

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
          include: ['layers/**/*.test.ts', 'server/**/*.test.ts', 'db/**/*.test.ts', 'shared/**/*.test.ts', 'app/**/*.test.ts', 'test/harness/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: ['**/*.integration.test.ts', '**/*.int.test.ts', '**/node_modules/**', 'test/fixtures/**'],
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
          include: ['**/*.integration.test.ts', '**/*.int.test.ts', 'test/integration/**/*.test.ts'],
          exclude: ['**/node_modules/**', 'test/fixtures/**'],
          globalSetup: ['test/support/global-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          environment: 'node',
          include: ['test/e2e/**/*.test.ts'],
          exclude: ['**/node_modules/**', 'test/fixtures/**'],
          globalSetup: ['test/support/global-setup.ts', 'test/e2e/build-once.ts'],
          testTimeout: 60_000,
          hookTimeout: 300_000,
          fileParallelism: false,
        },
      },
    ],
  },
})
