export interface Identity {
  sub: string
  email: string | null
}

export interface AuthUser {
  uuid: string
  sub: string
  email: string | null
  permissions: string[]
}

export type UserResolver = (identity: Identity) => Promise<AuthUser>
