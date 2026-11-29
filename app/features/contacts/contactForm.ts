import { z } from 'zod'
import type { ContactCreateInput, ContactDetailDto, ContactUpdateInput } from '#shared/contract/contact'
import { PhoneSchema } from '#shared/value-objects/phone'

/** Both names required, email and phone optional. */
export const contactFormSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.union([z.literal(''), z.email()]),
  phone: z.string().trim().refine(value => value === '' || PhoneSchema.safeParse(value).success, 'Invalid phone number'),
  isActive: z.boolean(),
})
export type ContactFormState = z.input<typeof contactFormSchema>
export type ContactFormValues = z.output<typeof contactFormSchema>

/** A file field: the contact's current file, a new one picked in the browser (uploaded on submit), or none. */
export type FileSlot = { uuid: string, name: string, url?: string } | File | null

export interface FileRefs { fileUuid: string | null, avatarUuid: string | null }

export function emptyContactForm(): ContactFormState {
  return { firstName: '', lastName: '', email: '', phone: '', isActive: true }
}

export function toContactForm(detail: ContactDetailDto): ContactFormState {
  return {
    firstName: detail.firstName ?? '',
    lastName: detail.lastName ?? '',
    email: detail.email ?? '',
    phone: detail.phone ?? '',
    isActive: detail.isActive,
  }
}

/** Existing files keep their uuid; new files must be uploaded first (`useFileUpload`). */
export function fileSlotUuid(slot: Exclude<FileSlot, File>): string | null {
  return slot === null ? null : slot.uuid
}

function edited(values: ContactFormValues) {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email === '' ? null : values.email,
    phone: values.phone === '' ? null : values.phone,
  }
}

export function toContactCreateInput(values: ContactFormValues, files: FileRefs): ContactCreateInput {
  return { ...edited(values), address: null, discount: null, balance: null, birthDate: null, ...files }
}

/** The update form does not edit address, discount, balance and birth date: they are sent back unchanged. */
export function toContactUpdateInput(uuid: string, values: ContactFormValues, files: FileRefs, detail: ContactDetailDto): ContactUpdateInput & { uuid: string } {
  return {
    uuid,
    ...edited(values),
    isActive: values.isActive,
    address: detail.address,
    discount: detail.discount,
    balance: detail.balance,
    birthDate: detail.birthDate,
    ...files,
  }
}
