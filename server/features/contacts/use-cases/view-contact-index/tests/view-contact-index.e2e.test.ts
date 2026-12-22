import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startWorkerProcess } from '~~/test/e2e/role-process'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useContactSearch } from '../../../tests/contact-search-e2e-setup'
import { useContacts } from '../../../tests/contacts-e2e-setup'

const app = await useE2eApp()
const { token, createSearchable, list, listUntil } = useContactSearch(app, useContacts(app))
let worker: Awaited<ReturnType<typeof startWorkerProcess>> | undefined

beforeAll(async () => {
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker?.stop()
})

describe('view-contact-index', () => {
  it('filters and sorts the list', async () => {
    await createSearchable('An', `Peeters ${token}`)
    await createSearchable('Bart', `Janssens ${token}`)
    await createSearchable('Cleo', `Claes ${token}`, false)

    const all = await listUntil(result => result.meta.total === 3)
    expect(all.meta.total).toBe(3)

    const inactive = await list('&filter[isActive]=false')
    expect(inactive.items.map(item => item.name)).toEqual([`Cleo Claes ${token}`])

    const desc = await list('&sort[0][key]=name&sort[0][order]=desc')
    expect(desc.items.map(item => item.name)).toEqual([`Cleo Claes ${token}`, `Bart Janssens ${token}`, `An Peeters ${token}`])
  })
})
