import type { FileDto, PresignedFileDto } from '~~/server/features/files/file.schemas'
import { fileStorageKey } from '~~/layers/platform/server/lib/files/keys'
import type { FileRow } from './file.repository'

/** Lifetime of presigned download URLs. */
export const PRESIGN_EXPIRES_IN_SECONDS = 120

export function toFileDto(row: FileRow): FileDto {
  return { uuid: row.uuid, name: row.name, mimeType: row.mimeType }
}

export async function presignFile(row: FileRow): Promise<PresignedFileDto> {
  const storage = useFileStorage()
  const { environment } = useRuntimeConfig()
  const url = (key: string) => storage.createDownloadUrl(key, { fileName: row.name, expiresInSeconds: PRESIGN_EXPIRES_IN_SECONDS })

  return {
    ...toFileDto(row),
    blurHash: row.blurHash,
    url: await url(row.key),
    variants: await Promise.all(row.variants.map(async variant => ({
      label: variant.label,
      url: await url(fileStorageKey({ env: environment, fileUuid: row.uuid, mimeType: row.mimeType, variantLabel: variant.label })),
    }))),
  }
}
