import type pg from 'pg'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { AuthUser, Identity, UserResolver } from '~~/layers/platform/server/lib/auth/types'
import type { AuthCaches, AuthenticatedUser } from './auth-caches'

async function getOrCreateUser(pool: pg.Pool, identity: Identity): Promise<AuthenticatedUser> {
  // The email comes from the token's `email` claim. Tokens without one (Zitadel
  // machine users, local JWT access tokens) get a placeholder.
  const email = identity.email ?? `${identity.sub}@no-email.invalid`

  await pool.query(
    `INSERT INTO public."user" (user_id, email) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
    [identity.sub, email],
  )

  const { rows } = await pool.query<{ uuid: UserUuid, email: string }>('SELECT uuid, email FROM public."user" WHERE user_id = $1', [identity.sub])
  const row = rows[0]

  if (row === undefined) {
    throw new Error(`User ${identity.sub} not found after get-or-create`)
  }

  return { userUuid: row.uuid, userId: identity.sub, email: row.email }
}

/** Three Redis caches in front of Postgres. */
export function createUserResolver(pool: pg.Pool, caches: AuthCaches): UserResolver {
  return async (identity: Identity): Promise<AuthUser> => {
    let user = await caches.authenticatedUsers.getAuthorizedUser(identity.sub)

    if (user === null) {
      user = await getOrCreateUser(pool, identity)
      await caches.authenticatedUsers.setAuthorizedUser(identity.sub, user)
    }

    const roleUuids = await caches.userRoles.getUserRoles(user.userUuid)
    const permissions = [...new Set(await caches.roles.getRolesPermissions(roleUuids))].sort()

    return { uuid: user.userUuid, sub: identity.sub, email: user.email, permissions }
  }
}
