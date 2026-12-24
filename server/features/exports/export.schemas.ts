import { z } from 'zod'

export const ExportUuid = z.uuid().brand<'ExportUuid'>()
export type ExportUuid = z.output<typeof ExportUuid>
