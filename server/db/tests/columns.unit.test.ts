import { describe, expect, it } from 'vitest'
import { formatUtcTimestamp, parseUtcTimestamp } from '../columns'

describe('utc timestamp columns', () => {
  it('reads the driver string as UTC', () => {
    expect(parseUtcTimestamp('2026-10-18 09:30:00.123')).toBe('2026-10-18T09:30:00.123Z')
  })
  it('writes the UTC wall time without an offset', () => {
    expect(formatUtcTimestamp('2026-10-18T11:30:00.123+02:00')).toBe('2026-10-18 09:30:00.123')
  })
})
