import { call, os } from '@orpc/server'
import type { RequestEvent } from 'nuxt/server'
import { describe, expect, it } from 'vitest'
import { UserUuid } from '../../../../shared/user.uuid'
import { ForbiddenError } from '../../errors'
import type { AuthedContext } from '../implement'
import { requirePermissions } from '../permissions'

const procedure = os.$context<AuthedContext>().use(requirePermissions('contact.write')).handler(() => 'ok')

function contextWith(permissions: string[]): AuthedContext {
  return {
    event: {} as RequestEvent,
    user: { uuid: UserUuid.parse('00000000-0000-4000-8000-000000000000'), sub: 'u', email: null, permissions },
  }
}

describe('requirePermissions', () => {
  it('lets a permitted user through', async () => {
    await expect(call(procedure, undefined, { context: contextWith(['contact.write']) })).resolves.toBe('ok')
  })

  it('rejects a user without the permission', async () => {
    await expect(call(procedure, undefined, { context: contextWith(['contact.read']) })).rejects.toBeInstanceOf(ForbiddenError)
  })
})
