import type { SQL } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import type { UserUuid } from '../../../../shared/user.uuid'
import type { DrizzleTransaction } from '../../drizzle'
import { createEventBus, defineDomainEvent, useEventBus } from '../bus'

const subject = { type: 'thing', id: (content: { id: string }) => content.id }
const thingCreated = defineDomainEvent<{ id: string }>('thing.created', 2, subject)
const thingDeleted = defineDomainEvent<{ id: string }>('thing.deleted', 1, subject)

function fakeTx() {
  const statements: Array<{ text: string, values: unknown[] }> = []
  const dialect = new PgDialect()
  const tx: DrizzleTransaction = {
    execute: async (query: SQL) => {
      const { sql, params } = dialect.sqlToQuery(query)
      statements.push({ text: sql, values: params })
      return { rows: [] }
    },
    rollback: () => {
      throw new Error('rollback')
    },
  }
  return { tx, statements }
}

describe('createEventBus', () => {
  it('does not compile on the plain database', () => {
    // @ts-expect-error each statement would commit on its own
    const emitOnDatabase = (db: NodePgDatabase) => createEventBus({ source: 'test-host' }).emit(db, thingCreated, { id: 't0' }, null)

    expect(emitOnDatabase).toBeTypeOf('function')
  })

  it('logs the versioned event in the transaction, then runs subscribers in order with the same tx', async () => {
    const bus = createEventBus({ source: 'test-host' })
    const { tx, statements } = fakeTx()
    const calls: string[] = []

    bus.on(thingCreated, async (content, context) => {
      calls.push(`first:${content.id}`)
      await context.tx.executeSql('SELECT $1', [content.id])
    })
    bus.on(thingCreated, (content) => {
      calls.push(`second:${content.id}`)
    })

    await bus.emit(tx, thingCreated, { id: 't1' }, 'u1' as UserUuid)

    expect(statements).toHaveLength(2)
    expect(statements[0]!.text).toContain('INSERT INTO public.domain_event_log')
    expect(statements[0]!.values).toEqual([2, 'test-host', 'thing.created', JSON.stringify({ id: 't1' }), 'u1', 'thing', 't1'])
    expect(statements[1]).toEqual({ text: 'SELECT $1', values: ['t1'] })
    expect(calls).toEqual(['first:t1', 'second:t1'])
  })

  it('propagates subscriber errors so the caller rolls back', async () => {
    const bus = createEventBus({ source: 'test-host' })
    bus.on(thingCreated, () => {
      throw new Error('subscriber failed')
    })

    await expect(bus.emit(fakeTx().tx, thingCreated, { id: 't2' }, null)).rejects.toThrow('subscriber failed')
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

    await bus.emit(fakeTx().tx, thingDeleted, { id: 't3' }, null)
    off()
    await bus.emit(fakeTx().tx, thingCreated, { id: 't4' }, null)

    expect(calls).toEqual(['deleted'])
  })
})

describe('useEventBus', () => {
  it('returns one bus per process', () => {
    expect(useEventBus()).toBe(useEventBus())
  })
})
