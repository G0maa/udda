import { describe, expect, it } from 'vitest'
import type { UserUuid } from '../../../../shared/user.uuid'
import type { SqlExecutor } from '../../sql'
import { createEventBus, defineDomainEvent, useEventBus } from '../bus'

const thingCreated = defineDomainEvent<{ id: string }>('thing.created', 2, 'thing')
const thingDeleted = defineDomainEvent<{ id: string }>('thing.deleted', 1, 'thing')

function fakeTx() {
  const statements: Array<{ text: string, values?: unknown[] }> = []
  const tx: SqlExecutor = {
    executeSql: async (text, values) => {
      statements.push({ text, values })
      return { rows: [] }
    },
  }
  return { tx, statements }
}

describe('createEventBus', () => {
  it('logs the versioned event in the transaction, then runs subscribers in order with the same tx', async () => {
    const bus = createEventBus({ source: 'test-host' })
    const { tx, statements } = fakeTx()
    const calls: string[] = []

    bus.on(thingCreated, async (content, context) => {
      calls.push(`first:${content.id}`)
      expect(context.tx).toBe(tx)
    })
    bus.on(thingCreated, (content) => {
      calls.push(`second:${content.id}`)
    })

    await bus.emit(thingCreated, { id: 't1' }, { tx, userUuid: 'u1' as UserUuid, subjectId: 't1' })

    expect(statements).toHaveLength(1)
    expect(statements[0]!.text).toContain('INSERT INTO public.domain_event_log')
    expect(statements[0]!.values).toEqual([2, 'test-host', 'thing.created', JSON.stringify({ id: 't1' }), 'u1', 'thing', 't1'])
    expect(calls).toEqual(['first:t1', 'second:t1'])
  })

  it('propagates subscriber errors so the caller rolls back', async () => {
    const bus = createEventBus({ source: 'test-host' })
    bus.on(thingCreated, () => {
      throw new Error('subscriber failed')
    })

    await expect(bus.emit(thingCreated, { id: 't2' }, { tx: fakeTx().tx })).rejects.toThrow('subscriber failed')
  })

  it('only runs subscribers of the emitted event, and supports unsubscribing', async () => {
    const bus = createEventBus({ source: 'test-host' })
    const calls: string[] = []
    const off = bus.on(thingCreated, () => {
      calls.push('created')
    })
    bus.on(thingDeleted, () => {
      calls.push('deleted')
    })

    await bus.emit(thingDeleted, { id: 't3' }, { tx: fakeTx().tx })
    off()
    await bus.emit(thingCreated, { id: 't4' }, { tx: fakeTx().tx })

    expect(calls).toEqual(['deleted'])
  })
})

describe('useEventBus', () => {
  it('returns one bus per process', () => {
    expect(useEventBus()).toBe(useEventBus())
  })
})
