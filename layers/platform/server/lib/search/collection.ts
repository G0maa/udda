import type { CollectionFieldSchema } from 'typesense/lib/Typesense/Collection'

export interface CollectionDefinition<TDoc extends { id: string }> {
  /** The alias the app queries; physical collections are `<name>_<timestamp>`. */
  name: string
  fields: CollectionFieldSchema[]
  defaultSortingField?: string
  /** Type carrier only. */
  readonly doc?: TDoc
}

export function defineCollection<TDoc extends { id: string }>(definition: Omit<CollectionDefinition<TDoc>, 'doc'>): CollectionDefinition<TDoc> {
  return definition
}

/** Reads the source of truth (Postgres) in batches. */
export interface Collector<TDoc> {
  fetchAll(): AsyncIterable<TDoc[]>
  fetchChanged(since: Date): AsyncIterable<TDoc[]>
  fetchRemovedIds(since: Date): AsyncIterable<string[]>
}
