import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { FileUuid } from '../files/file.schemas'
import type { ExportUuid } from './export.schemas'

/** Contents of the export succeeded and failed events. */
export const exportSucceeded = defineDomainEvent<{ exportUuid: ExportUuid, fileUuid: FileUuid, requestedByUserUuid: UserUuid }>('export.succeeded', 1, 'export')
export const exportFailed = defineDomainEvent<{ exportUuid: ExportUuid, requestedByUserUuid: UserUuid, errorMessage: string }>('export.failed', 1, 'export')
