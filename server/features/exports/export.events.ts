import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { FileUuid } from '../files/file.schemas'
import type { ExportUuid } from './export.schemas'

const subject = { type: 'export', id: (content: { exportUuid: ExportUuid }) => content.exportUuid }

/** Contents of the export succeeded and failed events. */
export const exportSucceeded = defineDomainEvent<{ exportUuid: ExportUuid, fileUuid: FileUuid, requestedByUserUuid: UserUuid }>('export.succeeded', 1, subject)
export const exportFailed = defineDomainEvent<{ exportUuid: ExportUuid, requestedByUserUuid: UserUuid, errorMessage: string }>('export.failed', 1, subject)
