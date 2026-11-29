import type { PresignedFileDto } from '#shared/contract/file'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { FileNotFoundError } from '../../file.errors'
import { presignFile } from '../../file-presigner'
import { findFile } from '../../file.repository'

export async function downloadFile(db: DrizzleExecutor, uuid: string): Promise<PresignedFileDto> {
  const row = await findFile(db, uuid)
  if (row === null) {
    throw new FileNotFoundError(uuid)
  }
  return presignFile(row)
}
