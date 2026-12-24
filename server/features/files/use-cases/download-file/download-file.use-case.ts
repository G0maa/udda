import type { PresignedFileDto } from '~~/server/features/files/file.schemas'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { FileNotFoundError } from '../../file.errors'
import { presignFile } from '../../file-presigner'
import { findFile } from '../../file.repository'
import type { FileUuid } from '../../file.schemas'

export async function downloadFile(db: DrizzleExecutor, uuid: FileUuid): Promise<PresignedFileDto> {
  const row = await findFile(db, uuid)
  if (row === null) {
    throw new FileNotFoundError(uuid)
  }
  return presignFile(row)
}
