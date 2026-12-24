import { describe, expect, it } from 'vitest'
import { MimeType, mimeTypeSuffix } from '../mime-type'

describe('MimeType', () => {
  it('accepts the allowed types', () => {
    expect(MimeType.safeParse('image/png').success).toBe(true)
    expect(MimeType.safeParse('application/pdf').success).toBe(true)
  })
  it('rejects types outside the allowed list', () => {
    expect(MimeType.safeParse('image/svg+xml').success).toBe(false)
  })
  it('maps a type to its file suffix', () => {
    expect(mimeTypeSuffix('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('docx')
    expect(mimeTypeSuffix('application/octet-stream')).toBe('bin')
  })
})
