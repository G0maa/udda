import { $fetch, fetch } from '@nuxt/test-utils/e2e'
import { afterAll, expect } from 'vitest'
import { createFileStorage } from '~~/layers/platform/server/lib/files/storage'
import { USERS } from '~~/test/support/env'
import { eventually } from '~~/test/support/eventually'
import { TEST_FILE_STORAGE } from '~~/test/support/files'
import type { E2eApp } from '~~/test/e2e/use-e2e-app'

export interface ExportView { uuid: string, status: string, fileName: string | null, downloadUrl: string | null, errorMessage: string | null }

export function useExports({ pool, bearer }: E2eApp) {
  const storage = createFileStorage(TEST_FILE_STORAGE)
  const created: string[] = []

  async function requestExport(): Promise<string> {
    const response = await fetch('/api/v1/contacts/export', { method: 'POST', headers: await bearer(USERS.admin) })
    expect(response.status).toBe(201)
    const { exportUuid } = await response.json() as { exportUuid: string }
    created.push(exportUuid)
    return exportUuid
  }

  async function viewExport(uuid: string): Promise<ExportView> {
    return $fetch<ExportView>(`/api/v1/exports/${uuid}`, { headers: await bearer(USERS.admin) })
  }

  /** Needs a running worker. */
  async function finishedExport(): Promise<ExportView> {
    const uuid = await requestExport()
    return eventually(() => viewExport(uuid), view => ['succeeded', 'failed'].includes(view.status), 20_000)
  }

  afterAll(async () => {
    await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [created])
    await pool.query('DELETE FROM export WHERE uuid = ANY($1)', [created])
    await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [created])
    await pool.query(`DELETE FROM boss.job WHERE name LIKE 'contacts.export%' AND data->>'exportUuid' = ANY($1)`, [created])
    for (const exportUuid of created) {
      await storage.delete(`exports/${exportUuid}.csv`).catch(() => {})
    }
  })

  return { requestExport, viewExport, finishedExport }
}
