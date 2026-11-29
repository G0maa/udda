import type { Client } from 'typesense'
import type { CollectionDefinition, Collector } from './collection'

export async function createPhysicalCollection(client: Client, collection: CollectionDefinition<{ id: string }>, now: Date): Promise<string> {
  const physicalName = `${collection.name}_${now.getTime()}`
  await client.collections().create({ name: physicalName, fields: collection.fields, default_sorting_field: collection.defaultSortingField })
  return physicalName
}

export async function importInto<TDoc extends { id: string }>(client: Client, physicalName: string, batches: AsyncIterable<TDoc[]>): Promise<number> {
  let count = 0
  for await (const batch of batches) {
    if (batch.length > 0) {
      await client.collections<TDoc>(physicalName).documents().import(batch, { action: 'upsert' })
      count += batch.length
    }
  }
  return count
}

async function currentTarget(client: Client, alias: string): Promise<string | null> {
  try {
    return (await client.aliases(alias).retrieve()).collection_name
  }
  catch {
    return null
  }
}

/** Build a new physical collection, point the alias at it, drop the old one. */
export async function reindexCollection<TDoc extends { id: string }>(deps: { client: Client, collection: CollectionDefinition<TDoc>, collector: Collector<TDoc>, now?: () => Date }): Promise<{ physicalName: string, documents: number }> {
  const previous = await currentTarget(deps.client, deps.collection.name)
  const physicalName = await createPhysicalCollection(deps.client, deps.collection, (deps.now ?? (() => new Date()))())
  const documents = await importInto(deps.client, physicalName, deps.collector.fetchAll())
  await deps.client.aliases().upsert(deps.collection.name, { collection_name: physicalName })

  if (previous !== null) {
    await deps.client.collections(previous).delete()
  }

  return { physicalName, documents }
}

export async function ensureCollection(client: Client, collection: CollectionDefinition<{ id: string }>): Promise<void> {
  if (await currentTarget(client, collection.name) === null) {
    const physicalName = await createPhysicalCollection(client, collection, new Date())
    await client.aliases().upsert(collection.name, { collection_name: physicalName })
  }
}
