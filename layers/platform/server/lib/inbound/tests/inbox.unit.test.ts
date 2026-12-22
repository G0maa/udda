import { describe, expect, it } from 'vitest'
import { InvalidInboundEventError, parseInboundEvent } from '../inbox'

describe('parseInboundEvent', () => {
  it('reads the CloudEvent fields it needs and ignores the rest', () => {
    const event = parseInboundEvent(JSON.stringify({ specversion: '1.0', id: 'e1', type: 'partner.announcement.published', source: 'partner', time: 'x', data: { message: 'Hi' } }))

    expect(event).toEqual({ id: 'e1', type: 'partner.announcement.published', source: 'partner', data: { message: 'Hi' } })
  })

  it('rejects non-JSON and events without an id', () => {
    expect(() => parseInboundEvent('nope')).toThrow(InvalidInboundEventError)
    expect(() => parseInboundEvent(JSON.stringify({ type: 't', source: 's', data: {} }))).toThrow(InvalidInboundEventError)
  })
})
