import type { SqlExecutor } from '../sql'

export const REALTIME_CHANNEL = 'realtime'
/** Postgres caps NOTIFY payloads at 8000 bytes. Messages carry IDs, never data (store first, then ping). */
export const MAX_PAYLOAD_BYTES = 7_900

export interface RealtimeMessage {
  topic: string
  payload: Record<string, unknown>
}

/** pg_notify inside the caller's transaction: delivered only if it commits. */
export async function publish(tx: SqlExecutor, topic: string, payload: Record<string, unknown>): Promise<void> {
  const body = JSON.stringify({ topic, payload } satisfies RealtimeMessage)
  const bytes = Buffer.byteLength(body)

  if (bytes > MAX_PAYLOAD_BYTES) {
    throw new Error(`Realtime message for ${topic} is ${bytes} bytes (max ${MAX_PAYLOAD_BYTES}): send IDs, not data`)
  }

  await tx.executeSql('SELECT pg_notify($1, $2)', [REALTIME_CHANNEL, body])
}

export function parseRealtimeMessage(raw: string): RealtimeMessage | null {
  try {
    const value: unknown = JSON.parse(raw)

    if (typeof value === 'object' && value !== null && 'topic' in value && typeof value.topic === 'string'
      && 'payload' in value && typeof value.payload === 'object' && value.payload !== null) {
      return { topic: value.topic, payload: value.payload as Record<string, unknown> }
    }

    return null
  }
  catch {
    return null
  }
}
