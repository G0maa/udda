import { $fetch, fetch } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import type { ContactDetailDto } from '~~/server/features/contacts/contact.schemas'
import { USERS } from '~~/test/support/env'
import { PNG_1PX } from '~~/test/support/png'
import { useE2eApp } from '~~/test/e2e/use-e2e-app'
import { useFiles } from '../../../../files/tests/files-e2e-setup'
import { emptyContact, useContacts } from '../../../tests/contacts-e2e-setup'

const app = await useE2eApp()
const { uploadedFile } = useFiles(app)
const { createContact } = useContacts(app)

describe('view-contact-detail', () => {
  it('returns the file and a presigned avatar', async () => {
    const avatarUuid = await uploadedFile('me.png', 'image/png')
    const fileUuid = await uploadedFile('cv.pdf', 'application/pdf')
    const uuid = await createContact({ ...emptyContact, firstName: 'Files', avatarUuid, fileUuid })

    const detail = await $fetch<ContactDetailDto>(`/api/v1/contacts/${uuid}`, { headers: await app.bearer(USERS.admin) })
    expect(detail.file).toEqual({ uuid: fileUuid, name: 'cv.pdf', mimeType: 'application/pdf' })
    expect(Buffer.from(await (await globalThis.fetch(detail.avatar!.url)).arrayBuffer())).toEqual(PNG_1PX)
  })

  it('lets a read-only user read a contact', async () => {
    const uuid = await createContact({ ...emptyContact, firstName: 'Readable' })

    expect((await fetch(`/api/v1/contacts/${uuid}`, { headers: await app.bearer(USERS.viewer) })).status).toBe(200)
  })
})
