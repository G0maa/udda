import { describe, expect, it } from 'vitest'
import { decodeNotificationKey, encodeNotificationKey } from '../notification-key'

describe('notification key', () => {
  it('round-trips the full-precision timestamp', () => {
    const key = { createdAt: '2026-10-07 10:00:00.123456+00', uuid: '11111111-1111-4111-8111-111111111111' }
    expect(decodeNotificationKey(encodeNotificationKey(key))).toEqual(key)
  })

  it('rejects garbage', () => {
    expect(decodeNotificationKey('not-a-key')).toBeNull()
  })
})
