import { oc } from '@orpc/contract'
import { z } from 'zod'
import { MonetarySchema } from '#shared/schemas/monetary.schema'
import { FileSchema, PresignedFileSchema } from '../../../files/file.schemas'
import { ContactInputSchema } from '../../contact.schemas'
import { ContactUuid } from '../../contact.uuid'

// The detail response returns the file objects, not the uuids.
const { fileUuid: _fileUuid, avatarUuid: _avatarUuid, ...ContactDetailFields } = ContactInputSchema.shape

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

export const viewContactDetailContract = oc
  .route({ method: 'GET', path: '/v1/contacts/{uuid}', tags: ['contact'], summary: 'View contact detail' })
  .input(z.object({ uuid: ContactUuid }))
  .output(ContactDetailSchema)
