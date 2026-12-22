import { fetch } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { USERS } from '~~/test/support/env'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'

const app = await useE2eApp()

describe('request-contact-export', () => {
  it('forbids the export without contact.export', async () => {
    expect((await fetch('/api/v1/contacts/export', { method: 'POST', headers: await app.bearer(USERS.viewer) })).status).toBe(403)
  })
})
