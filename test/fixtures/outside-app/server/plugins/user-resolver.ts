import { createHash } from 'node:crypto'
import { defineUserResolver } from '@udda/platform/server/lib/auth/resolver'
import { UserUuid } from '@udda/platform/shared/user.uuid'

/** No user table here: a stable uuid per subject is enough to prove the auth path. */
function uuidFromSub(sub: string): string {
  const hash = createHash('sha256').update(sub).digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

export default defineNitroPlugin(() => {
  defineUserResolver(async identity => ({ uuid: UserUuid.parse(uuidFromSub(identity.sub)), sub: identity.sub, email: identity.email, permissions: [] }))
})
