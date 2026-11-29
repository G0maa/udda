import { execSync } from 'node:child_process'

export function compose(args: string): string {
  return execSync(`docker compose ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

export function sql(query: string): string {
  return execSync('docker compose exec -T postgres psql -U postgres -d udda -tA -v ON_ERROR_STOP=1', { input: query, encoding: 'utf8' }).trim()
}

export async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs: number, label: string): Promise<number> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await check()) return Date.now() - start
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error(`Timed out: ${label}`)
}
