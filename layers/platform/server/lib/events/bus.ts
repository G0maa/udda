import { hostname } from 'node:os'
import { createHooks } from 'hookable'
import type { SqlExecutor } from '../sql'
import type { UserUuid } from '../../../shared/user.uuid'

const INSERT_DOMAIN_EVENT = `
  INSERT INTO public.domain_event_log (version, source, type, content, user_uuid, subject_type, subject_id)
  VALUES ($1, $2, $3, $4, $5, $6, $7)`

/** Bump the version when the content shape of an event changes. */
export interface DomainEventDefinition<TContent extends object> {
  readonly type: string
  readonly version: number
  readonly subjectType?: string
  /** Type carrier only; never set. */
  readonly content?: TContent
}

export function defineDomainEvent<TContent extends object>(type: string, version: number, subjectType?: string): DomainEventDefinition<TContent> {
  return { type, version, subjectType }
}

export interface EmitOptions {
  /** The caller's transaction: the log row, the subscribers' work and their enqueues commit together. */
  tx: SqlExecutor
  userUuid?: UserUuid | null
  subjectId?: string
}

export interface SubscriberContext {
  tx: SqlExecutor
}

export type Subscriber<TContent> = (content: TContent, context: SubscriberContext) => Promise<void> | void

export interface EventBus {
  on<TContent extends object>(event: DomainEventDefinition<TContent>, subscriber: Subscriber<TContent>): () => void
  emit<TContent extends object>(event: DomainEventDefinition<TContent>, content: TContent, options: EmitOptions): Promise<void>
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

    async emit(event, content, emitOptions) {
      await emitOptions.tx.executeSql(INSERT_DOMAIN_EVENT, [
        event.version,
        options.source,
        event.type,
        JSON.stringify(content),
        emitOptions.userUuid ?? null,
        event.subjectType ?? null,
        emitOptions.subjectId ?? null,
      ])
      await hooks.callHook(event.type, content, { tx: emitOptions.tx })
    },
  }
}

let defaultBus: EventBus | undefined

/** The process's bus: the app and every feature layer emit and subscribe on the same one. */
export function useEventBus(): EventBus {
  defaultBus ??= createEventBus({ source: hostname() })
  return defaultBus
}
