import { oc } from '@orpc/contract'
import { z } from 'zod'
import { PhoneSchema } from '../value-objects/phone'
import { AddressSchema } from '../schemas/address.schema'
import { FileSchema, PresignedFileSchema } from '~~/server/features/files/file.schemas'
import { MonetarySchema } from '../schemas/monetary.schema'
import { PageMetaSchema, PaginationQuerySchema } from '../schemas/pagination.schema'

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
  fileUuid: z.uuid().nullable(),
  avatarUuid: z.uuid().nullable(),
}

export const ContactCreateSchema = z.object(ContactFields)
export const ContactUpdateSchema = z.object({ ...ContactFields, isActive: z.boolean() })
export type ContactCreateInput = z.input<typeof ContactCreateSchema>
export type ContactUpdateInput = z.input<typeof ContactUpdateSchema>

// The detail response returns the file objects, not the uuids.
const { fileUuid: _fileUuid, avatarUuid: _avatarUuid, ...ContactDetailFields } = ContactFields

export const ContactDetailSchema = z.object({
  uuid: z.uuid(),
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
  uuid: z.uuid(),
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

export const contactContract = {
  list: oc
    .route({ method: 'GET', path: '/v1/contacts', tags: ['contact'], summary: 'List contacts' })
    .input(ContactListQuerySchema)
    .output(z.object({ items: z.array(ContactIndexItemSchema), meta: PageMetaSchema })),
  create: oc
    .route({ method: 'POST', path: '/v1/contacts', successStatus: 201, tags: ['contact'], summary: 'Create a contact' })
    .input(ContactCreateSchema)
    .output(z.object({ uuid: z.uuid() })),
  get: oc
    .route({ method: 'GET', path: '/v1/contacts/{uuid}', tags: ['contact'], summary: 'View contact detail' })
    .input(z.object({ uuid: z.uuid() }))
    .output(ContactDetailSchema),
  update: oc
    .route({ method: 'PUT', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Update a contact' })
    .input(ContactUpdateSchema.extend({ uuid: z.uuid() })),
  delete: oc
    .route({ method: 'DELETE', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Delete a contact' })
    .input(z.object({ uuid: z.uuid() })),
  // The CSV is made by a job.
  export: oc
    .route({ method: 'POST', path: '/v1/contacts/export', successStatus: 201, tags: ['contact'], summary: 'Export all contacts as CSV (asynchronous)' })
    .output(z.object({ exportUuid: z.uuid() })),
}
