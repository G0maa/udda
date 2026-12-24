import { mimeTypeSuffix, type MimeTypeValue } from '../../../shared/mime-type'

/** Storage key: `<env>/<uuid>[-<variant>].<suffix>`. */
export function fileStorageKey(options: { env: string, fileUuid: string, mimeType: MimeTypeValue, variantLabel?: string }): string {
  const name = options.variantLabel === undefined ? options.fileUuid : `${options.fileUuid}-${options.variantLabel}`
  return `${options.env}/${name}.${mimeTypeSuffix(options.mimeType)}`
}
