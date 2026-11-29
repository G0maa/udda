import { createHmac, timingSafeEqual } from 'node:crypto'
import { UnauthorizedApiError } from '../errors'

export const SIGNATURE_HEADER = 'x-webhook-signature'
const DEFAULT_TOLERANCE_SECONDS = 300

export class InvalidSignatureError extends UnauthorizedApiError {
  readonly code = 'invalid_signature'
  readonly meta = undefined
}

function hmac(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex')
}

/** Stripe-style: `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`. Partners and tests sign with it. */
export function signWebhook(secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  return `t=${timestamp},v1=${hmac(secret, `${timestamp}.${body}`)}`
}

export interface VerifyWebhookOptions {
  secret: string
  header: string | undefined
  /** The raw body, exactly as received. */
  body: string
  toleranceSeconds?: number
  now?: number
}

export function verifyWebhookSignature(options: VerifyWebhookOptions): void {
  if (options.secret === '') {
    throw new Error('Webhook secret is not configured')
  }

  if (options.header === undefined || options.header === '') {
    throw new InvalidSignatureError('Missing signature')
  }

  const parts = new Map(options.header.split(',').map((part) => {
    const index = part.indexOf('=')
    return [part.slice(0, index).trim(), part.slice(index + 1).trim()] as const
  }))
  const timestamp = Number(parts.get('t'))
  const signature = parts.get('v1')

  if (!Number.isInteger(timestamp) || signature === undefined || !/^[0-9a-f]+$/.test(signature)) {
    throw new InvalidSignatureError('Malformed signature')
  }

  const now = options.now ?? Math.floor(Date.now() / 1000)

  if (Math.abs(now - timestamp) > (options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS)) {
    throw new InvalidSignatureError('Signature timestamp outside the tolerance')
  }

  const expected = Buffer.from(hmac(options.secret, `${timestamp}.${options.body}`), 'hex')
  const actual = Buffer.from(signature, 'hex')

  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new InvalidSignatureError('Signature mismatch')
  }
}
