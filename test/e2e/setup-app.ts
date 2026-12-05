import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setup } from '@nuxt/test-utils/e2e'

const root = fileURLToPath(new URL('../..', import.meta.url))

export const OUTPUT_DIR = fileURLToPath(new URL('../../.output', import.meta.url))

/** Starts the server from the `.output` that `build-once.ts` produced, instead of building per file. */
export async function setupApp(): Promise<void> {
  // `build: true` loaded `.env` through `loadNuxt`; vars already set (by `configureTestEnv`) win.
  const envFile = join(root, '.env')
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile)
  }
  await setup({
    rootDir: root,
    server: true,
    build: false,
    setupTimeout: 300_000,
    nuxtConfig: { nitro: { output: { dir: OUTPUT_DIR } } },
  })
}
