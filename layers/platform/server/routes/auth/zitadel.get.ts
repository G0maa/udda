import { defineEventHandler, deleteCookie, getCookie, getQuery, sendRedirect, setCookie } from 'nuxt/server'
import { safeReturnPath } from '../../lib/auth/return-to'

const RETURN_TO_COOKIE = 'auth-return-to'

const zitadel = defineOAuthZitadelEventHandler({
  config: {
    scope: ['openid', 'profile', 'email'],
  },
  async onSuccess(event, { user }) {
    await setUserSession(event, {
      user: {
        sub: String(user.sub),
        email: typeof user.email === 'string' ? user.email : null,
      },
    })

    const returnTo = safeReturnPath(getCookie(event, RETURN_TO_COOKIE))
    deleteCookie(event, RETURN_TO_COOKIE, { path: '/auth' })
    return sendRedirect(event, returnTo)
  },
  onError(event, error) {
    console.error('Zitadel login failed', error)
    return sendRedirect(event, '/?login=failed')
  },
})

// `/auth/zitadel?returnTo=/contacts`: the page the user asked for survives the round trip to Zitadel.
export default defineEventHandler((event) => {
  const { code, returnTo } = getQuery(event)

  if (code === undefined && typeof returnTo === 'string') {
    setCookie(event, RETURN_TO_COOKIE, safeReturnPath(returnTo), { httpOnly: true, sameSite: 'lax', path: '/auth', maxAge: 600 })
  }

  return zitadel(event)
})
