import type { UserManager } from 'oidc-client-ts'

let manager: Promise<UserManager> | undefined

/** Browser only. oidc-client-ts is imported lazily so cookie pages and SSR never load it. */
export function useOidc(): Promise<UserManager> {
  if (import.meta.server) {
    throw new Error('useOidc() is browser-only')
  }

  manager ??= import('oidc-client-ts').then(({ UserManager, WebStorageStateStore }) => {
    const { oidc } = useRuntimeConfig().public
    const origin = window.location.origin

    return new UserManager({
      authority: oidc.authority,
      client_id: oidc.clientId,
      redirect_uri: `${origin}/spa/callback`,
      post_logout_redirect_uri: `${origin}/spa/contacts`,
      response_type: 'code',
      scope: 'openid profile email',
      userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    })
  })

  return manager
}

/** The OIDC `state` may only send the user to an SPA page (no `//other.host`). */
export function spaReturnPath(state: unknown): string {
  return typeof state === 'string' && /^\/spa\/[^/\\]/.test(state) ? state : '/spa/contacts'
}
