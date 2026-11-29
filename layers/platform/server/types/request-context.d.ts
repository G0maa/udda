import type { AuthUser } from '../lib/auth/types'

declare module 'nuxt/schema' {
  interface RequestEventContext {
    authUser?: AuthUser
  }
}

export {}
