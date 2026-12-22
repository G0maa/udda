import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { searchClient } from '~~/test/support/contacts'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useContactSearch } from '../../../../contacts/tests/contact-search-e2e-setup'
import { useContacts } from '../../../../contacts/tests/contacts-e2e-setup'

const run = promisify(execFile)
const root = fileURLToPath(new URL('../../../../../../', import.meta.url))
const startedAt = new Date()
const app = await useE2eApp()
const { token, createSearchable, list, listUntil } = useContactSearch(app, useContacts(app))
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

/** The CLI from source (the test build has no cli.mjs; the bundled one runs in the full-stack suite's search-rebuild spec). */
function cli(...args: string[]) {
  return run(process.execPath, ['--import', 'tsx', 'server/cli.ts', ...args], { cwd: root, env: { ...process.env, NUXT_DATABASE_URL: TEST_DATABASE_URL } })
}

describe('rebuild-search-collection', () => {
  it('reindexes once for two parallel CronJob runs and keeps the list complete', async () => {
    await createSearchable('An', `Peeters ${token}`)
    await createSearchable('Bart', `Janssens ${token}`)
    expect((await listUntil(result => result.meta.total === 2)).meta.total).toBe(2)

    const before = (await searchClient.aliases('contacts').retrieve()).collection_name
    const outputs = await Promise.all([cli('enqueue', 'search.rebuild', '{"collection":"contacts"}'), cli('enqueue', 'search.rebuild', '{"collection":"contacts"}')])
    expect(outputs.filter(output => output.stdout.includes('enqueued'))).toHaveLength(1)

    const deadline = Date.now() + 30_000
    let state = ''
    while (state !== 'completed' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 250))
      const { rows } = await app.pool.query(`SELECT state FROM boss.job WHERE name = 'search.rebuild' AND created_on >= $1`, [startedAt])
      expect(rows.length).toBe(1)
      state = rows[0].state
    }
    expect(state).toBe('completed')

    const after = (await searchClient.aliases('contacts').retrieve()).collection_name
    expect(after).not.toBe(before)
    expect((await list()).meta.total).toBe(2)
  })
})
