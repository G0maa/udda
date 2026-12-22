import { describe, expect, it } from 'vitest'
import { InvalidSignatureError, signWebhook, verifyWebhookSignature } from '../signature'

const secret = 'test-secret'
const body = '{"id":"e1"}'
const now = 1_790_000_000

describe('webhook signatures', () => {
  it('accepts a valid signature', () => {
    expect(() => verifyWebhookSignature({ secret, body, header: signWebhook(secret, body, now), now })).not.toThrow()
  })

  it('rejects a tampered body', () => {
    expect(() => verifyWebhookSignature({ secret, body: '{"id":"e2"}', header: signWebhook(secret, body, now), now })).toThrow(InvalidSignatureError)
  })

  it('rejects another secret', () => {
    expect(() => verifyWebhookSignature({ secret, body, header: signWebhook('other', body, now), now })).toThrow(expect.objectContaining({ detail: 'Signature mismatch' }))
  })

  it('rejects an old timestamp (replay)', () => {
    expect(() => verifyWebhookSignature({ secret, body, header: signWebhook(secret, body, now - 301), now })).toThrow(expect.objectContaining({ detail: expect.stringContaining('tolerance') }))
  })

  it('rejects a missing or malformed header', () => {
    expect(() => verifyWebhookSignature({ secret, body, header: undefined, now })).toThrow(expect.objectContaining({ detail: 'Missing signature' }))
    expect(() => verifyWebhookSignature({ secret, body, header: 'v1=abc', now })).toThrow(expect.objectContaining({ detail: 'Malformed signature' }))
  })

  it('refuses to run without a secret', () => {
    expect(() => verifyWebhookSignature({ secret: '', body, header: signWebhook(secret, body, now), now })).toThrow('not configured')
  })
})
