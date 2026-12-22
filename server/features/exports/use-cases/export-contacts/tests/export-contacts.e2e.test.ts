import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eventually } from '~~/test/support/eventually'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { emptyContact, useContacts } from '../../../../contacts/tests/contacts-e2e-setup'
import { useExports } from '../../../tests/exports-e2e-setup'

const app = await useE2eApp()
const { createContact } = useContacts(app)
const { finishedExport, requestExport, viewExport } = useExports(app)
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined
let anUuid: string
let bartUuid: string

async function jobState(exportUuid: string): Promise<{ state: string, retry_count: number } | undefined> {
  const { rows } = await app.pool.query(`SELECT state, retry_count FROM boss.job WHERE name = 'contacts.export' AND data->>'exportUuid' = $1`, [exportUuid])
  return rows[0]
}

beforeAll(async () => {
  worker = await startWorkerProcess()
  anUuid = await createContact({ ...emptyContact, firstName: 'An, "the" baker', lastName: 'Peeters' })
  bartUuid = await createContact({ ...emptyContact, firstName: 'Bart', lastName: 'Janssens', phone: '+32470123456' })
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('export-contacts', () => {
  it('writes every contact to the CSV', async () => {
    const { downloadUrl } = await finishedExport()

    const csv = await (await fetch(downloadUrl!)).text()
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('uuid,firstName,lastName,email,phone')
    expect(lines).toContain(`${anUuid},"An, ""the"" baker",Peeters,,`)
    // E.164 starts with "+": the formula guard prefixes an apostrophe.
    expect(lines).toContain(`${bartUuid},Bart,Janssens,,"'+32470123456"`)
  })

  it('finishes once when the worker is killed mid-job', async () => {
    await worker?.stop()
    const slow = await startWorkerProcess({ NUXT_EXPORTS_DELAY_BEFORE_COMMIT_MS: '4000' })
    const exportUuid = await requestExport()

    const active = await eventually(() => jobState(exportUuid), job => job?.state === 'active', 15_000)
    expect(active?.state).toBe('active')
    await new Promise(resolve => setTimeout(resolve, 1_000))
    await slow.kill()

    worker = await startWorkerProcess()
    const job = await eventually(() => jobState(exportUuid), value => value?.state === 'completed', 45_000)
    expect(job).toMatchObject({ state: 'completed' })
    expect(job!.retry_count).toBeGreaterThanOrEqual(1)

    expect((await viewExport(exportUuid)).status).toBe('succeeded')
    expect((await app.pool.query('SELECT count(*)::int AS n FROM file WHERE uuid = $1', [exportUuid])).rows[0].n).toBe(1)
    expect((await app.pool.query(`SELECT count(*)::int AS n FROM domain_event_log WHERE subject_id = $1 AND type = 'export.succeeded'`, [exportUuid])).rows[0].n).toBe(1)
  }, 90_000)
})
