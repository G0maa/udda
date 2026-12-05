import { afterEach, describe, expect, it } from 'vitest'
import { parseTimestamptz } from '../columns'

const originalTz = process.env.TZ

afterEach(() => {
  if (originalTz === undefined) {
    delete process.env.TZ
  }
  else {
    process.env.TZ = originalTz
  }
})

describe.each(['UTC', 'Africa/Cairo', 'America/New_York'])('timestamptz column in %s', (tz) => {
  it('reads driver strings with their offset', () => {
    process.env.TZ = tz

    expect(parseTimestamptz('2026-05-06 09:08:09.123456+02')).toBe('2026-05-06T07:08:09.123Z')
    expect(parseTimestamptz('2026-01-01 00:00:00+00')).toBe('2026-01-01T00:00:00.000Z')
  })
})
