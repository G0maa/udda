---
title: Redis cache for a read path
track: side
---

## Goal
Cache one hot read, such as a user's todo counts, in Redis and invalidate it when todos change. Replicas share Redis, so a cache in process memory would go stale on one replica while another writes. The cache entry is dropped from the same event that announces the change, and a TTL bounds the damage if an invalidation is ever missed.

## Look at
- `layers/platform/server/lib/cache/redis-cache.ts`
- `server/features/users/auth-caches.ts`
- `layers/platform/server/plugins/storage.ts`
- `server/events/app.subscribers.ts`

## Hints
- Pick a read that is expensive and tolerates brief staleness. Decide the key and the TTL before you write code.
- Invalidate from the todo events. Think about the subscriber running inside the transaction: a reader between delete and commit can refill the old value.
- Compare with Nitro's own cache helpers and decide which fits a value that several processes must invalidate. `useStorage('redis')` is the Redis mount.
- `auth-caches.ts` shows only fill and TTL. The repo has no event-driven invalidation precedent, so you wire a subscriber like those in `server/events/app.subscribers.ts`.

## Done when
- [ ] A cache for the read exists on top of `createRedisCache`, with a prefix and TTL.
- [ ] The read fills the cache, and todo events delete the entry.
- [ ] A test you wrote shows a second read is served from Redis, and that a create or delete is visible afterwards. Run it with `pnpm test:integration`.
- [ ] You can describe the stale-read window and why the TTL bounds it.

## Further reading
- [Nitro: storage](https://nitro.build/docs/storage)
- [Nitro: cache](https://nitro.build/docs/cache)
- [Redis: EXPIRE](https://redis.io/docs/latest/commands/expire/)
