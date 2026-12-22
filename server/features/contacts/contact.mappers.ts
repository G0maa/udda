import type { z } from 'zod'
import type { ContactCreateSchema, ContactDetailDto } from '~~/server/features/contacts/contact.schemas'
import type { PresignedFileDto } from '~~/server/features/files/file.schemas'
import { toPrecision } from '#shared/value-objects/money'
import { toFileDto } from '../files/file-presigner'
import type { FileRow } from '../files/file.repository'
import type { ContactRow, ContactValues } from './contact.repository'

/** Monetary columns: EUR at precision 4. */
export const DISCOUNT_PRECISION = 4

export function requestToContactRow(input: z.output<typeof ContactCreateSchema>): ContactValues {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email?.toLocaleLowerCase() ?? null,
    phone: input.phone,
    address: input.address,
    discount: input.discount === null ? null : toPrecision(input.discount, DISCOUNT_PRECISION).amount,
    balance: input.balance,
    birthDate: input.birthDate,
    fileUuid: input.fileUuid,
    avatarUuid: input.avatarUuid,
  }
}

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
