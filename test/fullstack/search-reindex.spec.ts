import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import { sql, waitFor } from './support/compose'
import { adminApi, createContact, removeContacts, uniqueToken, waitForSearch } from './support/contacts'

const run = promisify(exec)
const lastName = uniqueToken('Reindex')
const created: string[] = []

test.afterAll(async () => {
  await removeContacts(created)
})

async function aliasTarget(): Promise<string> {
  const response = await fetch('http://localhost:58108/aliases/contacts', { headers: { 'X-TYPESENSE-API-KEY': 'udda-typesense-key' } })
  return (await response.json()).collection_name
}

test('CronJob stand-in run twice in parallel → one search.reindex job, alias moved, list still complete', async () => {
  test.setTimeout(120_000)
  const api = await adminApi()
  for (const firstName of ['One', 'Two', 'Three']) {
    created.push(await createContact(api, { firstName, lastName }))
  }
  await waitForSearch(api, lastName, 3)
  const before = await aliasTarget()
  const since = sql('SELECT now()')

  const outputs = await Promise.all([1, 2].map(() => run('docker compose --profile cron run --rm cron-search-reindex')))
  const text = outputs.map(output => output.stdout).join('\n')
  expect(text.match(/search\.reindex: enqueued/g)).toHaveLength(1)
  expect(text.match(/search\.reindex: skipped/g)).toHaveLength(1)

  await waitFor(() => sql(`SELECT state FROM boss.job WHERE name = 'search.reindex' AND created_on >= '${since}'`) === 'completed', 60_000, 'reindex completed')
  expect(sql(`SELECT count(*) FROM boss.job WHERE name = 'search.reindex' AND created_on >= '${since}'`)).toBe('1')
  expect(await aliasTarget()).not.toBe(before)
  await waitForSearch(api, lastName, 3)
})
