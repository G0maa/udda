import type { UserUuid } from '../../../shared/user.uuid'

export interface Identity {
  sub: string
  email: string | null
}

export interface AuthUser {
  uuid: UserUuid
  sub: string
  email: string | null
  permissions: string[]
}

export type UserResolver = (identity: Identity) => Promise<AuthUser>
