import { z } from 'zod'

export const FileUuid = z.uuid().brand<'FileUuid'>()
export type FileUuid = z.output<typeof FileUuid>
