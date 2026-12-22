import { createStorage } from 'unstorage'
import { describe, expect, it, vi } from 'vitest'
import { createRedisCache } from '../redis-cache'

describe('createRedisCache', () => {
  it('builds prefixed keys and round-trips values', async () => {
    const storage = createStorage()
    const cache = createRedisCache<string[]>({ storage, prefix: 'role', ttlSeconds: 7200 })

    await cache.put('r1', ['a'])

    expect(cache.key('r1')).toBe('role.r1')
    expect(await storage.getItem('role.r1')).toEqual(['a'])
    expect(await cache.get('r1')).toEqual(['a'])
    expect(await cache.get('r2')).toBeNull()
  })

  it('reads and writes several values, with the ttl on every write', async () => {
    const storage = createStorage()
    const setItem = vi.spyOn(storage, 'setItem')
    const cache = createRedisCache<number>({ storage, prefix: 'p', ttlSeconds: 42 })

    await cache.putMany([['a', 1], ['b', 2]])

    expect(await cache.getMany(['a', 'x', 'b'])).toEqual([1, null, 2])
    expect(setItem).toHaveBeenCalledWith('p.a', 1, { ttl: 42 })
    expect(setItem).toHaveBeenCalledWith('p.b', 2, { ttl: 42 })
  })

  it('deletes values', async () => {
    const cache = createRedisCache<number>({ storage: createStorage(), prefix: 'p', ttlSeconds: 60 })
    await cache.putMany([['a', 1], ['b', 2]])

    await cache.delete(['a', 'b'])

    expect(await cache.getMany(['a', 'b'])).toEqual([null, null])
  })
})
