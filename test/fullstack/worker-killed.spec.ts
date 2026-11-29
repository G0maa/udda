import { expect, test } from '@playwright/test'
import { compose, sql, waitFor } from './support/compose'
import { adminApi, removeExports } from './support/contacts'

const exports: string[] = []

test.afterAll(async () => {
  await removeExports(exports)
})

// Needs EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 in the compose environment: the worker pauses between the S3 upload and the commit.
test('worker killed during the export job: retried by the restarted worker, one file, one event', async () => {
  test.setTimeout(150_000)
  const api = await adminApi()

  const started = await api.post('/api/v1/contacts/export')
  expect(started.status()).toBe(201)
  const { exportUuid } = await started.json() as { exportUuid: string }
  exports.push(exportUuid)
  const job = () => sql(`SELECT state || ',' || retry_count FROM boss.job WHERE name = 'contacts.export' AND data->>'exportUuid' = '${exportUuid}'`)

  await waitFor(() => job().startsWith('active'), 15_000, 'job active')
  await new Promise(resolve => setTimeout(resolve, 2_000)) // inside the 8 s delay
  compose('kill worker')
  compose('start worker')

  await waitFor(() => sql(`SELECT status FROM public.export WHERE uuid = '${exportUuid}'`) === 'succeeded', 120_000, 'export succeeded after restart')
  expect(job()).toMatch(/^completed,[1-9]/)
  expect(sql(`SELECT count(*) FROM public.file WHERE uuid = '${exportUuid}'`)).toBe('1')
  expect(sql(`SELECT count(*) FROM public.domain_event_log WHERE subject_id = '${exportUuid}' AND type = 'export.succeeded'`)).toBe('1')
})
