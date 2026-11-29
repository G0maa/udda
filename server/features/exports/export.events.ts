import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'

/** Contents of the export succeeded and failed events. */
export const exportSucceeded = defineDomainEvent<{ exportUuid: string, fileUuid: string, requestedByUserUuid: string }>('export.succeeded', 1, 'export')
export const exportFailed = defineDomainEvent<{ exportUuid: string, requestedByUserUuid: string, errorMessage: string }>('export.failed', 1, 'export')
