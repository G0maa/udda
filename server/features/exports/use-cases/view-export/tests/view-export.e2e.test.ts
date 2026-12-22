import { fetch } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ADMIN_2, ensureSecondAdmin } from '~~/test/support/notification-fixtures'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { type ExportView, useExports } from '../../../tests/exports-e2e-setup'

const app = await useE2eApp()
const { finishedExport, viewExport } = useExports(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined
let finished: ExportView

beforeAll(async () => {
  await ensureSecondAdmin(app.pool)
  worker = await startWorkerProcess()
  finished = await finishedExport()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('view-export', () => {
  it('shows a finished export with a download URL', async () => {
    const view = await viewExport(finished.uuid)
    expect(view).toMatchObject({ uuid: finished.uuid, status: 'succeeded', fileName: 'contacts.csv', errorMessage: null })

    const download = await globalThis.fetch(view.downloadUrl!)
    expect(download.headers.get('content-disposition')).toBe('attachment; filename="contacts.csv"')
  })

  it('hides an export from other users', async () => {
    const response = await fetch(`/api/v1/exports/${finished.uuid}`, { headers: await app.bearer(ADMIN_2) })
    expect(response.status).toBe(404)
    expect((await response.json()).errors[0].code).toBe('export_not_found')
  })
})
