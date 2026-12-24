import { hostname } from 'node:os'
import { createHooks } from 'hookable'
import { type DrizzleTransaction, toSqlExecutor } from '../drizzle'
import type { SqlExecutor } from '../sql'
import type { UserUuid } from '../../../shared/user.uuid'

const INSERT_DOMAIN_EVENT = `
  INSERT INTO public.domain_event_log (version, source, type, content, user_uuid, subject_type, subject_id)
  VALUES ($1, $2, $3, $4, $5, $6, $7)`

/** What an event is about: stored as `subject_type` and `subject_id`. */
export interface EventSubject<TContent extends object> {
  readonly type: string
  readonly id: (content: TContent) => string
}

/** Bump the version when the content shape of an event changes. */
export interface DomainEventDefinition<TContent extends object> {
  readonly type: string
  readonly version: number
  readonly subject: EventSubject<TContent>
  /** Type carrier only; never set. */
  readonly content?: TContent
}

export function defineDomainEvent<TContent extends object>(type: string, version: number, subject: EventSubject<TContent>): DomainEventDefinition<TContent> {
  return { type, version, subject }
}

export interface SubscriberContext {
  tx: SqlExecutor
}

export type Subscriber<TContent> = (content: TContent, context: SubscriberContext) => Promise<void> | void

export interface EventBus {
  on<TContent extends object>(event: DomainEventDefinition<TContent>, subscriber: Subscriber<TContent>): () => void
  /** The log row, the subscribers' work and their enqueues commit with `tx`. `actorUuid` is null for system and partner changes. */
  emit<TContent extends object>(tx: DrizzleTransaction, event: DomainEventDefinition<TContent>, content: TContent, actorUuid: UserUuid | null): Promise<void>
}

/**
 * In-process bus on hookable (Nitro's hook library).
 * Subscribers run inside the emitting transaction, in registration order; a failing subscriber rolls
 * the change back. "Asynchronous" work is a subscriber that enqueues a job with `{ db: tx }`.
 */
export function createEventBus(options: { source: string }): EventBus {
  const hooks = createHooks<Record<string, Subscriber<object>>>()

  return {
    on: (event, subscriber) => hooks.hook(event.type, subscriber as Subscriber<object>),

    async emit(tx, event, content, actorUuid) {
      const executor = toSqlExecutor(tx)

      await executor.executeSql(INSERT_DOMAIN_EVENT, [
        event.version,
        options.source,
        event.type,
        JSON.stringify(content),
        actorUuid,
        event.subject.type,
        event.subject.id(content),
      ])
      await hooks.callHook(event.type, content, { tx: executor })
    },
  }
}

let defaultBus: EventBus | undefined

/** The process's bus: the app and every feature layer emit and subscribe on the same one. */
export function useEventBus(): EventBus {
  defaultBus ??= createEventBus({ source: hostname() })
  return defaultBus
}
