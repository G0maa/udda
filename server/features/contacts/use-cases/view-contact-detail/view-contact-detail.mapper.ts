import type { PresignedFileDto } from '~~/server/features/files/file.schemas'
import { toFileDto } from '../../../files/file-presigner'
import type { FileRow } from '../../../files/file.repository'
import { DISCOUNT_PRECISION } from '../../contact.mappers'
import type { ContactRow } from '../../contact.repository'
import type { ContactDetailDto } from './view-contact-detail.contract'

export function contactRowToDetailResponse(row: ContactRow, files: { file: FileRow | null, avatar: PresignedFileDto | null }): ContactDetailDto {
  return {
    uuid: row.uuid,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    isActive: row.isActive,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    phone: row.phone,
    address: row.address ?? null,
    discount: row.discount === null ? null : { amount: row.discount, currency: 'EUR', precision: DISCOUNT_PRECISION },
    balance: row.balance ?? null,
    birthDate: row.birthDate,
    file: files.file === null ? null : toFileDto(files.file),
    avatar: files.avatar,
  }
}
