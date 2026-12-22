import { z } from 'zod'
import { PhoneSchema } from '#shared/value-objects/phone'
import { AddressSchema } from '#shared/schemas/address.schema'
import { FileSchema, PresignedFileSchema } from '../files/file.schemas'
import { MonetarySchema } from '#shared/schemas/monetary.schema'
import { PaginationQuerySchema } from '#shared/schemas/pagination.schema'
import { FileUuid } from '../files/file.uuid'
import { ContactUuid } from './contact.uuid'

/** Monetary input: EUR only, precision at most 4, not negative. */
const EurSchema = MonetarySchema.extend({ currency: z.literal('EUR'), amount: z.number().int().min(0), precision: z.number().int().min(0).max(4) })

const ContactFields = {
  firstName: z.string().trim().min(1).nullable(),
  lastName: z.string().trim().min(1).nullable(),
  email: z.email().nullable(),
  phone: PhoneSchema.nullable(),
  address: AddressSchema.nullable(),
  discount: EurSchema.nullable(),
  balance: MonetarySchema.extend({ precision: z.number().int().min(0).max(4) }).nullable(),
  birthDate: z.iso.date().nullable(),
  fileUuid: FileUuid.nullable(),
  avatarUuid: FileUuid.nullable(),
}

export const ContactCreateSchema = z.object(ContactFields)
export const ContactUpdateSchema = z.object({ ...ContactFields, isActive: z.boolean() })
export type ContactCreateInput = z.input<typeof ContactCreateSchema>
export type ContactUpdateInput = z.input<typeof ContactUpdateSchema>

// The detail response returns the file objects, not the uuids.
const { fileUuid: _fileUuid, avatarUuid: _avatarUuid, ...ContactDetailFields } = ContactFields

export const ContactDetailSchema = z.object({
  uuid: ContactUuid,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  isActive: z.boolean(),
  ...ContactDetailFields,
  phone: z.string().nullable(),
  // Stored as an EUR amount at precision 4.
  discount: MonetarySchema.extend({ currency: z.literal('EUR') }).nullable(),
  balance: MonetarySchema.nullable(),
  file: FileSchema.nullable(),
  avatar: PresignedFileSchema.nullable(),
})
export type ContactDetailDto = z.infer<typeof ContactDetailSchema>

/** Index item, read from Typesense. */
export const ContactIndexItemSchema = z.object({
  uuid: ContactUuid,
  isActive: z.boolean(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: AddressSchema.nullable(),
})
export type ContactIndexItemDto = z.infer<typeof ContactIndexItemSchema>

export const ContactListQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().min(1).optional(),
  filter: z.object({ isActive: z.enum(['true', 'false']).optional() }).optional(),
  sort: z.array(z.object({ key: z.enum(['name']), order: z.enum(['asc', 'desc']) })).min(1).optional(),
})
export type ContactListQuery = z.output<typeof ContactListQuerySchema>
