import { describe, expect, it } from 'vitest'
import { relativeTime } from '../relative-time'

const now = new Date('2026-10-18T12:00:00.000Z')

describe('relativeTime', () => {
  it('picks the largest fitting unit', () => {
    expect(relativeTime('2026-10-18T11:57:00.000Z', 'en', now)).toBe('3 minutes ago')
    expect(relativeTime('2026-10-17T12:00:00.000Z', 'en', now)).toBe('yesterday')
  })
  it('falls back to seconds', () => {
    expect(relativeTime('2026-10-18T11:59:50.000Z', 'en', now)).toBe('10 seconds ago')
  })
})
