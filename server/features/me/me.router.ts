import type { AuthUser } from '~~/layers/platform/server/lib/auth/types'

export function getMe(user: AuthUser) {
  return { uuid: user.uuid, email: user.email, permissions: user.permissions }
}
