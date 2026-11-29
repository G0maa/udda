import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { useTestContext } from '@nuxt/test-utils/e2e'

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer()
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      server.close(() => resolve(port))
    })
  })
}

/** Starts another process from the same build with another role (multi-process from the first test). */
export async function startRoleProcess(role: 'worker' | 'consumer', env: Record<string, string> = {}) {
  const outputDir = useTestContext().nuxt!.options.nitro.output!.dir!
  const port = await freePort()
  const output: string[] = []
  const child = spawn(process.execPath, [join(outputDir, 'server/index.mjs')], {
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), NUXT_ROLE: role, NUXT_REPLICA_NAME: `e2e-${role}`, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', chunk => output.push(String(chunk)))
  child.stderr.on('data', chunk => output.push(String(chunk)))

  const deadline = Date.now() + 30_000

  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) {
        break
      }
    }
    catch { /* not listening yet */ }
    await new Promise(resolve => setTimeout(resolve, 200))
  }

  return {
    output,
    async stop(): Promise<void> {
      child.kill('SIGTERM')
      await new Promise(resolve => child.once('exit', resolve))
    },
    /** Like `docker compose kill`: no graceful stop, the active job is left behind. */
    async kill(): Promise<void> {
      child.kill('SIGKILL')
      await new Promise(resolve => child.once('exit', resolve))
    },
  }
}

/** Starts a second process from the same build with NUXT_ROLE=worker. */
export function startWorkerProcess(env: Record<string, string> = {}) {
  return startRoleProcess('worker', env)
}
