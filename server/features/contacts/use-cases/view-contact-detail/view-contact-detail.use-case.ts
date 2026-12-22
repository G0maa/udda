import type { ContactDetailDto } from '~~/server/features/contacts/contact.schemas'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { presignFile } from '../../../files/file-presigner'
import { findFiles } from '../../../files/file.repository'
import { ContactNotFoundError } from '../../contact.errors'
import { contactRowToDetailResponse } from '../../contact.mappers'
import { findContact } from './view-contact-detail.repository'
import type { ContactUuid } from '../../contact.uuid'

export async function viewContactDetail(db: DrizzleExecutor, uuid: ContactUuid): Promise<ContactDetailDto> {
  const row = await findContact(db, uuid)
  if (row === null) {
    throw new ContactNotFoundError(uuid)
  }
  const files = await findFiles(db, [row.fileUuid, row.avatarUuid].filter(fileUuid => fileUuid !== null))
  const file = files.find(candidate => candidate.uuid === row.fileUuid) ?? null
  const avatar = files.find(candidate => candidate.uuid === row.avatarUuid) ?? null
  return contactRowToDetailResponse(row, { file, avatar: avatar === null ? null : await presignFile(avatar) })
}
