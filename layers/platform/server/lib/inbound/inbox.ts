import { z } from 'zod'
import { BadRequestApiError } from '../errors'
import type { SqlExecutor } from '../sql'

/** One table for webhook and broker events; the event id is unique across both paths. */
const INBOX_DDL = `
  CREATE SCHEMA IF NOT EXISTS platform;
  CREATE TABLE IF NOT EXISTS platform.inbound_event (
    uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id varchar(200) NOT NULL UNIQUE,
    via varchar(16) NOT NULL,
    source varchar NOT NULL,
    type varchar NOT NULL,
    payload jsonb NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz
  );`

/** The CloudEvent fields the inbox needs; other fields are ignored. */
export const InboundEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(200),
  source: z.string().min(1).max(200),
  data: z.record(z.string(), z.unknown()),
})
export type InboundEvent = z.infer<typeof InboundEventSchema>
export type InboundVia = 'webhook' | 'broker'

export interface ReceiveResult {
  inboundEventUuid: string | null
  duplicate: boolean
}

export class InvalidInboundEventError extends BadRequestApiError {
  readonly code = 'invalid_inbound_event'
  readonly meta = undefined
}

/** Run by `cli.mjs migrate`, like the pg-boss schema. Idempotent. */
export async function installInboxSchema(executor: SqlExecutor): Promise<void> {
  await executor.executeSql(INBOX_DDL)
}

export function parseInboundEvent(raw: string): InboundEvent {
  let json: unknown

  try {
    json = JSON.parse(raw)
  }
  catch {
    throw new InvalidInboundEventError('Body is not JSON')
  }

  const result = InboundEventSchema.safeParse(json)

  if (!result.success) {
    throw new InvalidInboundEventError(`Not an inbound event: ${result.error.issues.map(issue => issue.path.join('.') || issue.message).join(', ')}`)
  }

  return result.data
}

/**
 * Inside the caller's transaction: the first copy of an event id is stored and `onNew` runs (e.g. an
 * enqueue with `{ db: tx }`); later copies, from either path, are reported as duplicates.
 */
export async function receiveInboundEvent(
  tx: SqlExecutor,
  event: InboundEvent,
  via: InboundVia,
  onNew: (inboundEventUuid: string) => Promise<void>,
): Promise<ReceiveResult> {
  const { rows } = await tx.executeSql(
    `INSERT INTO platform.inbound_event (event_id, via, source, type, payload)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING uuid`,
    [event.id, via, event.source, event.type, JSON.stringify(event)],
  )
  const inboundEventUuid = rows[0]?.uuid as string | undefined

  if (inboundEventUuid === undefined) {
    return { inboundEventUuid: null, duplicate: true }
  }

  await onNew(inboundEventUuid)

  return { inboundEventUuid, duplicate: false }
}
