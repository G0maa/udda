import { z } from 'zod'

/** Allowed MIME types and their file suffixes. */
export const MIME_TYPE_SUFFIX = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'text/html': 'html',
  'text/csv': 'csv',
  'application/x-ndjson': 'ndjson',
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/tiff': 'tiff',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/octet-stream': 'bin',
} as const

export type MimeTypeValue = keyof typeof MIME_TYPE_SUFFIX

export const MimeType = z.enum(Object.keys(MIME_TYPE_SUFFIX) as [MimeTypeValue, ...MimeTypeValue[]])

export function mimeTypeSuffix(mimeType: MimeTypeValue): string {
  return MIME_TYPE_SUFFIX[mimeType]
}
