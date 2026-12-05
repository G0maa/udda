import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { OUTPUT_DIR } from './setup-app'

/** CI sets `E2E_SKIP_BUILD=1` and downloads `.output` from the build job. */
export default function setup(): void {
  if (process.env.E2E_SKIP_BUILD === '1') {
    if (!existsSync(join(OUTPUT_DIR, 'server/index.mjs'))) {
      throw new Error('E2E_SKIP_BUILD=1 but .output is missing: run pnpm build')
    }
    return
  }
  execFileSync('pnpm', ['build'], { stdio: 'inherit' })
}
