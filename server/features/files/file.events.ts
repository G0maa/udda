import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'
import type { FileUuid } from './file.schemas'

const subject = { type: 'file', id: (content: { fileUuid: FileUuid }) => content.fileUuid }

export const fileCreated = defineDomainEvent<{ fileUuid: FileUuid, fileName: string }>('file.created', 1, subject)
export const fileUploaded = defineDomainEvent<{ fileUuid: FileUuid, fileName: string, blurHash: string | null }>('file.uploaded', 2, subject)
