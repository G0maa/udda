import { z } from 'zod'

/** CloudEvents 1.0, JSON format. The inbox (`inbound/inbox.ts`) reads the same envelope from partners. */
export const CloudEventSchema = z.object({
  specversion: z.literal('1.0'),
  id: z.string().min(1),
  type: z.string().min(1),
  source: z.string().min(1),
  subject: z.string().min(1),
  time: z.iso.datetime(),
  datacontenttype: z.literal('application/json'),
  data: z.record(z.string(), z.unknown()),
})
export type CloudEvent = z.infer<typeof CloudEventSchema>

export function toCloudEvent(options: { id: string, type: string, source: string, subject: string, data: Record<string, unknown>, time: string }): CloudEvent {
  return {
    specversion: '1.0',
    id: options.id,
    type: options.type,
    source: options.source,
    subject: options.subject,
    time: options.time,
    datacontenttype: 'application/json',
    data: options.data,
  }
}
