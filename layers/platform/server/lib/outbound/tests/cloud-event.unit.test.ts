import { describe, expect, it } from 'vitest'
import { parseInboundEvent } from '../../inbound/inbox'
import { toCloudEvent } from '../cloud-event'

const event = toCloudEvent({
  id: 'e-1',
  type: 'contact.created',
  source: 'udda',
  subject: 'contact/c-1',
  data: { uuid: 'c-1' },
  time: '2026-10-18T09:00:00.000Z',
})

describe('toCloudEvent', () => {
  it('builds a CloudEvents 1.0 JSON event', () => {
    expect(event).toEqual({
      specversion: '1.0',
      id: 'e-1',
      type: 'contact.created',
      source: 'udda',
      subject: 'contact/c-1',
      time: '2026-10-18T09:00:00.000Z',
      datacontenttype: 'application/json',
      data: { uuid: 'c-1' },
    })
  })

  it('is what the inbox accepts from partners (one shape both ways)', () => {
    expect(parseInboundEvent(JSON.stringify(event))).toEqual({ id: 'e-1', type: 'contact.created', source: 'udda', data: { uuid: 'c-1' } })
  })
})
