import type { Storage, StorageValue } from 'unstorage'

export interface RedisCacheOptions {
  storage: Storage
  /** Key namespace, e.g. 'user-auth'. */
  prefix: string
  ttlSeconds: number
}

export interface RedisCache<T> {
  key(id: string): string
  get(id: string): Promise<T | null>
  getMany(ids: readonly string[]): Promise<Array<T | null>>
  put(id: string, value: T): Promise<void>
  putMany(entries: ReadonlyArray<readonly [string, T]>): Promise<void>
  delete(ids: readonly string[]): Promise<void>
}

/** Redis cache on Nitro storage. Keys: `${prefix}.${id}`. */
export function createRedisCache<T extends StorageValue>(options: RedisCacheOptions): RedisCache<T> {
  const key = (id: string) => `${options.prefix}.${id}`

  return {
    key,
    get: id => options.storage.getItem<T>(key(id)),
    async getMany(ids) {
      if (ids.length === 0) {
        return []
      }

      const items = await options.storage.getItems<T>(ids.map(key))
      const byKey = new Map(items.map(item => [item.key, item.value as T | null]))

      return ids.map(id => byKey.get(key(id)) ?? null)
    },
    async put(id, value) {
      await options.storage.setItem(key(id), value, { ttl: options.ttlSeconds })
    },
    async putMany(entries) {
      await Promise.all(entries.map(([id, value]) => options.storage.setItem(key(id), value, { ttl: options.ttlSeconds })))
    },
    async delete(ids) {
      await Promise.all(ids.map(id => options.storage.removeItem(key(id))))
    },
  }
}
