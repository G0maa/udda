#!/usr/bin/env node
// Proves layers/platform works from an outside path.
//   link    → the app depends on link:<repo>/layers/platform (a local checkout outside the app)
//   tarball → the app installs `pnpm pack` output (what a published package would be)
// Usage: node scripts/prove-outside-layer.mjs [link|tarball|both]   (needs Postgres + Redis from compose)
import { execSync, spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const repo = resolve(import.meta.dirname, '..')
const platformDir = join(repo, 'layers/platform')
const arg = process.argv[2] ?? 'both'
const modes = arg === 'both' ? ['link', 'tarball'] : [arg]
const results = []
const env = {
  ...process.env,
  TZ: 'UTC',
  NODE_ENV: 'production',
  NUXT_DATABASE_URL: 'postgres://postgres:password@localhost:55432/udda',
  NUXT_REDIS_URL: 'redis://localhost:56379',
  NUXT_APP_SECRET: 'outside-app-secret-of-at-least-32-characters',
  NUXT_AUTH_TEST_MODE: 'true',
  NUXT_JOBS_SCHEMA: 'outside_boss',
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function record(name, ok, detail) {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`)
  console.log(results.at(-1))
}

function tail(text, lines = 3) {
  return String(text).trim().split('\n').slice(-lines).join(' | ')
}

function step(name, command, cwd) {
  const started = Date.now()

  try {
    const output = execSync(command, { cwd, env: { ...env, NODE_ENV: 'development' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    record(name, true, `${((Date.now() - started) / 1000).toFixed(1)} s, ${tail(output, 1)}`)
    return true
  }
  catch (error) {
    record(name, false, tail(`${error.stdout ?? ''}${error.stderr ?? ''}`, 8))
    return false
  }
}

async function startServer(dir, port, role) {
  const output = []
  const child = spawn(process.execPath, ['.output/server/index.mjs'], {
    cwd: dir,
    env: { ...env, PORT: String(port), NUXT_ROLE: role, NUXT_REPLICA_NAME: `outside-${role}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', chunk => output.push(String(chunk)))
  child.stderr.on('data', chunk => output.push(String(chunk)))

  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) {
        return { child, output }
      }
    }
    catch { /* not listening yet */ }
    await sleep(200)
  }

  child.kill('SIGTERM')
  throw new Error(`${role} did not start: ${tail(output.join(''), 10)}`)
}

async function check(name, run) {
  try {
    record(name, true, await run())
  }
  catch (error) {
    record(name, false, error.message)
  }
}

async function prove(mode) {
  const dir = mkdtempSync(join(tmpdir(), `udda-outside-${mode}-`))
  cpSync(join(repo, 'test/fixtures/outside-app'), dir, { recursive: true })
  const pkgPath = join(dir, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))

  if (mode === 'link') {
    pkg.dependencies['@udda/platform'] = `link:${platformDir}`
  }
  else {
    execSync(`pnpm pack --pack-destination ${dir}`, { cwd: platformDir, stdio: 'ignore' })
    const tarball = readdirSync(dir).find(file => file.endsWith('.tgz'))
    pkg.dependencies['@udda/platform'] = `file:./${tarball}`
  }

  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2))
  record(`${mode}: app directory`, true, dir)

  if (!step(`${mode}: pnpm install`, 'pnpm install', dir) || !step(`${mode}: nuxt build`, 'pnpm exec nuxt build', dir)) {
    return
  }

  step(`${mode}: nuxt typecheck`, 'pnpm exec nuxt typecheck', dir)
  step(`${mode}: duplicate packages in .output`, 'ls .output/server/node_modules/.nitro 2>/dev/null | tr "\\n" " " || echo none', dir)
  step(`${mode}: cli build`, 'node node_modules/@udda/platform/cli/build.mjs cli.ts .output/cli.mjs', dir)

  if (!step(`${mode}: cli migrate`, 'node .output/cli.mjs migrate', dir)) {
    return
  }

  const web = await startServer(dir, 3210, 'web')
  const worker = await startServer(dir, 3211, 'worker')
  const base = 'http://127.0.0.1:3210'

  try {
    await check(`${mode}: SSR page`, async () => {
      const html = await (await fetch(`${base}/`)).text()
      if (!html.includes('Outside app')) throw new Error('heading missing')
      return 'renders "Outside app"'
    })

    const login = await fetch(`${base}/auth/test-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sub: 'outside-user', email: 'outside@udda.local' }),
    })
    const cookie = login.headers.getSetCookie().map(value => value.split(';')[0]).join('; ')

    await check(`${mode}: cookie login + oRPC procedure`, async () => {
      const response = await fetch(`${base}/api/v1/whoami`, { headers: { cookie } })
      const body = await response.json()
      if (response.status !== 200 || body.sub !== 'outside-user') throw new Error(`${response.status} ${JSON.stringify(body)}`)
      return `login ${login.status}, whoami 200 ${body.uuid}`
    })

    await check(`${mode}: OpenAPI spec`, async () => {
      const spec = await (await fetch(`${base}/api/spec.json`)).json()
      if (spec.paths['/v1/whoami'] === undefined || spec.components.securitySchemes.bearerAuth === undefined) throw new Error('path or scheme missing')
      return `${Object.keys(spec.paths).length} paths, bearer + cookie schemes`
    })

    await check(`${mode}: SSE endpoint`, async () => {
      const controller = new AbortController()
      const response = await fetch(`${base}/api/realtime`, { headers: { cookie }, signal: controller.signal })
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      const { value } = await reader.read()
      controller.abort()
      if (!value.includes('event: ready')) throw new Error(value)
      return 'ready event'
    })

    await check(`${mode}: job enqueued by web, handled by worker`, async () => {
      const response = await fetch(`${base}/api/v1/pings`, { method: 'POST', headers: { cookie, origin: base } })
      if (response.status !== 202) throw new Error(`POST ${response.status}`)

      for (let attempt = 0; attempt < 60; attempt++) {
        const { handledBy } = await (await fetch(`${base}/api/v1/pings/last`, { headers: { cookie } })).json()
        if (handledBy === 'outside-worker') return 'handled by outside-worker'
        await sleep(250)
      }

      throw new Error('worker did not handle the job')
    })

    await check(`${mode}: worker serves no app HTTP`, async () => {
      const status = (await fetch('http://127.0.0.1:3211/api/v1/whoami', { headers: { cookie } })).status
      if (status !== 404) throw new Error(String(status))
      return '404'
    })
  }
  finally {
    web.child.kill('SIGTERM')
    worker.child.kill('SIGTERM')
    await sleep(500)
  }
}

for (const mode of modes) {
  try {
    await prove(mode)
  }
  catch (error) {
    record(`${mode}: run`, false, error.message)
  }
}

mkdirSync(join(repo, 'test-results'), { recursive: true })
writeFileSync(join(repo, 'test-results/outside-layer.txt'), `${results.join('\n')}\n`)
const failed = results.filter(line => line.startsWith('FAIL')).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed === 0 ? 0 : 1)
