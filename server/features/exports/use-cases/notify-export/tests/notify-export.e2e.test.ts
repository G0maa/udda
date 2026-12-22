import { fetch, url } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { nextEvent, readSse } from '~~/test/support/sse'
import { loginWithCookie } from '~~/test/e2e/fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useExports } from '../../../tests/exports-e2e-setup'

const app = await useE2eApp()
const { requestExport } = useExports(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('notify-export', () => {
  it('pings the browser when the export is finished', async () => {
    const cookie = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const me = await (await fetch('/api/me', { headers: { cookie } })).json() as { uuid: string }
    const controller = new AbortController()
    const stream = await globalThis.fetch(url('/api/realtime'), { headers: { cookie }, signal: controller.signal })

    try {
      const events = readSse(stream)
      const ready = await nextEvent(events, event => event.event === 'ready')
      expect(JSON.parse(ready.data).topics).toContain(`user.${me.uuid}.export.finished`)

      const exportUuid = await requestExport()
      const message = await nextEvent(events, event => event.event === 'message', 20_000)
      expect(JSON.parse(message.data)).toMatchObject({ topic: `user.${me.uuid}.export.finished`, payload: { type: 'export.succeeded', data: { exportUuid, status: 'succeeded' } } })
    }
    finally {
      controller.abort()
    }
  })
})
