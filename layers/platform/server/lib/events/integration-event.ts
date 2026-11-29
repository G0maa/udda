import { randomUUID } from 'node:crypto'
import { hostname } from 'node:os'

/**
 * A CloudEvent-shaped envelope. `specversion` holds the event type's payload version, not the
 * CloudEvents spec version ('1.0', which the outbound envelope uses). Realtime messages carry IDs only.
 */
export function integrationEvent<TData extends Record<string, unknown>>(type: string, version: number, data: TData) {
  return {
    id: randomUUID(),
    time: new Date().toISOString(),
    datacontenttype: 'application/json',
    source: hostname(),
    type,
    specversion: String(version),
    data,
  }
}
