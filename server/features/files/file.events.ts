import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'

export const fileCreated = defineDomainEvent<{ fileUuid: string, fileName: string }>('file.created', 1, 'file')
export const fileUploaded = defineDomainEvent<{ fileUuid: string, fileName: string, blurHash: string | null }>('file.uploaded', 2, 'file')
