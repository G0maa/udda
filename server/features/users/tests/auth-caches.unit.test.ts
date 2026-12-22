import { createStorage } from 'unstorage'
import { describe, expect, it, vi } from 'vitest'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import { createRoleCache, createUserRoleCache } from '../auth-caches'

describe('createUserRoleCache', () => {
  it('loads the role UUIDs once, then serves them from the cache until cleared', async () => {
    const load = vi.fn(async () => ['role-1'])
    const cache = createUserRoleCache(createStorage(), 7200, load)
    const userUuid = 'user-1' as UserUuid

    expect(await cache.getUserRoles(userUuid)).toEqual(['role-1'])
    expect(await cache.getUserRoles(userUuid)).toEqual(['role-1'])
    expect(load).toHaveBeenCalledTimes(1)

    await cache.clearUserRoles([userUuid])
    await cache.getUserRoles(userUuid)
    expect(load).toHaveBeenCalledTimes(2)
  })
})

describe('createRoleCache', () => {
  it('combines cached roles with one batch load for the missing ones', async () => {
    const load = vi.fn(async (uuids: string[]) => new Map(uuids.map(uuid => [uuid, [`${uuid}.read`]])))
    const cache = createRoleCache(createStorage(), 7200, load)

    expect(await cache.getRolesPermissions(['a'])).toEqual(['a.read'])
    expect(await cache.getRolesPermissions(['a', 'b', 'c'])).toEqual(['a.read', 'b.read', 'c.read'])
    expect(load).toHaveBeenNthCalledWith(2, ['b', 'c'])
  })

  it('returns no permissions for no roles without loading', async () => {
    const load = vi.fn(async () => new Map<string, string[]>())

    expect(await createRoleCache(createStorage(), 7200, load).getRolesPermissions([])).toEqual([])
    expect(load).not.toHaveBeenCalled()
  })

  it('reloads cleared roles', async () => {
    const load = vi.fn(async (uuids: string[]) => new Map(uuids.map(uuid => [uuid, ['x']])))
    const cache = createRoleCache(createStorage(), 7200, load)
    await cache.getRolesPermissions(['a'])

    await cache.clearRolesPermissions(['a'])
    await cache.getRolesPermissions(['a'])

    expect(load).toHaveBeenCalledTimes(2)
  })
})
