// Helpers shared by the multi-process proof scripts.
import { execSync } from 'node:child_process'

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
export const sh = command => execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
export const sql = query => execSync('docker compose exec -T postgres psql -U postgres -d udda -tA -v ON_ERROR_STOP=1', { input: query, encoding: 'utf8' }).trim()

export function createRecorder() {
  const results = []

  return {
    results,
    record(name, ok, detail) {
      results.push({ name, ok, detail })
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`)
    },
  }
}

export async function waitFor(check, timeoutMs, label) {
  const start = Date.now()

  while (Date.now() - start < timeoutMs) {
    if (await check()) {
      return Date.now() - start
    }
    await sleep(250)
  }

  throw new Error(`Timed out: ${label}`)
}

export async function login(app, sub, email) {
  const response = await fetch(`${app}/auth/test-login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sub, email }),
  })

  if (response.status !== 204) {
    throw new Error(`test-login → ${response.status}`)
  }

  return response.headers.getSetCookie().map(cookie => cookie.split(';')[0]).join('; ')
}

export function openStream(response, controller) {
  const stream = { messages: [], ended: false, controller }

  void (async () => {
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''

    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) {
          break
        }
        buffer += value
        let end = buffer.indexOf('\n\n')
        while (end !== -1) {
          const block = buffer.slice(0, end)
          buffer = buffer.slice(end + 2)
          const event = /^event: ?(.*)$/m.exec(block)?.[1] ?? 'message'
          const data = /^data: ?(.*)$/m.exec(block)?.[1] ?? ''
          if (event === 'message') {
            stream.messages.push(JSON.parse(data))
          }
          end = buffer.indexOf('\n\n')
        }
      }
    }
    catch { /* the proof aborts the stream when it is done */ }
    finally {
      stream.ended = true
    }
  })()

  return stream
}

/** Opens SSE connections through the proxy until each replica holds one. */
export async function connectBothReplicas(app, cookie) {
  const byReplica = new Map()

  for (let attempt = 0; attempt < 40 && byReplica.size < 2; attempt++) {
    const controller = new AbortController()
    const response = await fetch(`${app}/api/realtime`, { headers: { cookie }, signal: controller.signal })
    const replica = response.headers.get('x-replica')

    // A replica that is still starting answers 502 from the proxy, without an x-replica header.
    if (!response.ok || replica === null) {
      controller.abort()
      await sleep(250)
      continue
    }

    if (byReplica.has(replica)) {
      controller.abort()
      continue
    }

    byReplica.set(replica, openStream(response, controller))
  }

  return byReplica
}
