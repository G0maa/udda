/** Opaque keyset cursor. Keeps Postgres's full-precision timestamp text, so no row is skipped. */
export interface NotificationKey {
  createdAt: string
  uuid: string
}

export function encodeNotificationKey(key: NotificationKey): string {
  return Buffer.from(JSON.stringify([key.createdAt, key.uuid])).toString('base64url')
}

export function decodeNotificationKey(value: string): NotificationKey | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))

    if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
      return { createdAt: parsed[0], uuid: parsed[1] }
    }

    return null
  }
  catch {
    return null
  }
}
