const LOGIN_PATH = '/auth/zitadel'

/** Where to send the user after login: a same-origin path only (no open redirect), never the login route itself. */
export function safeReturnPath(value: string | undefined): string {
  if (value === undefined || !/^\/(?![/\\])[\x21-\x7E]*$/.test(value) || value.startsWith(LOGIN_PATH)) {
    return '/'
  }

  return value
}
