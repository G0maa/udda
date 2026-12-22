import type pg from 'pg'
import type { Storage } from 'unstorage'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import { createRedisCache } from '~~/layers/platform/server/lib/cache/redis-cache'

/** The authenticated user, with the email that AuthUser exposes. */
export interface AuthenticatedUser {
  userUuid: UserUuid
  userId: string
  email: string
}

/** `user-auth.<sub>`. */
export function createAuthenticatedUserCache(storage: Storage, ttlSeconds: number) {
  const cache = createRedisCache<AuthenticatedUser>({ storage, prefix: 'user-auth', ttlSeconds })

  return {
    getAuthorizedUser: (sub: string) => cache.get(sub),
    setAuthorizedUser: (sub: string, user: AuthenticatedUser) => cache.put(sub, user),
  }
}

/** `user-role.<userUuid>` → role UUIDs, loaded on a miss. */
export function createUserRoleCache(storage: Storage, ttlSeconds: number, loadRoleUuids: (userUuid: UserUuid) => Promise<string[]>) {
  const cache = createRedisCache<string[]>({ storage, prefix: 'user-role', ttlSeconds })

  return {
    async getUserRoles(userUuid: UserUuid): Promise<string[]> {
      const cached = await cache.get(userUuid)

      if (cached !== null) {
        return cached
      }

      const roleUuids = await loadRoleUuids(userUuid)
      await cache.put(userUuid, roleUuids)

      return roleUuids
    },
    /** Cleared when a user's roles are set. */
    clearUserRoles: (userUuids: readonly UserUuid[]) => cache.delete(userUuids),
  }
}

/** `role.<roleUuid>` → permissions; missing roles are loaded in one query. */
export function createRoleCache(storage: Storage, ttlSeconds: number, loadPermissions: (roleUuids: string[]) => Promise<Map<string, string[]>>) {
  const cache = createRedisCache<string[]>({ storage, prefix: 'role', ttlSeconds })

  return {
    async getRolesPermissions(roleUuids: readonly string[]): Promise<string[]> {
      if (roleUuids.length === 0) {
        return []
      }

      const cached = await cache.getMany(roleUuids)
      const permissions = cached.flatMap(entry => entry ?? [])
      const missing = roleUuids.filter((_uuid, index) => cached[index] === null)

      if (missing.length > 0) {
        const loaded = await loadPermissions(missing)
        await cache.putMany([...loaded.entries()])
        permissions.push(...[...loaded.values()].flat())
      }

      return permissions
    },
    /** Cleared when a role's permissions change or the role is deleted. */
    clearRolesPermissions: (roleUuids: readonly string[]) => cache.delete(roleUuids),
  }
}

export interface AuthCaches {
  authenticatedUsers: ReturnType<typeof createAuthenticatedUserCache>
  userRoles: ReturnType<typeof createUserRoleCache>
  roles: ReturnType<typeof createRoleCache>
}

export function createAuthCaches(pool: pg.Pool, storage: Storage, ttlSeconds: number): AuthCaches {
  return {
    authenticatedUsers: createAuthenticatedUserCache(storage, ttlSeconds),
    userRoles: createUserRoleCache(storage, ttlSeconds, async (userUuid) => {
      const { rows } = await pool.query<{ role_uuid: string }>('SELECT role_uuid FROM public.user_role WHERE user_uuid = $1', [userUuid])
      return rows.map(row => row.role_uuid)
    }),
    roles: createRoleCache(storage, ttlSeconds, async (roleUuids) => {
      const { rows } = await pool.query<{ uuid: string, permissions: string[] }>('SELECT uuid, permissions FROM public.role WHERE uuid = ANY($1::uuid[])', [roleUuids])
      return new Map(rows.map(row => [row.uuid, row.permissions]))
    }),
  }
}
