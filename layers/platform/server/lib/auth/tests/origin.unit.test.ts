import { describe, expect, it } from 'vitest'
import { ForbiddenError } from '../../errors'
import { assertSameOriginForCookieMutation } from '../origin'

const requestOrigin = 'http://localhost:3000'

describe('assertSameOriginForCookieMutation', () => {
  it('allows safe methods from any origin', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS', 'get']) {
      expect(() => assertSameOriginForCookieMutation({ method, origin: 'http://evil.test', requestOrigin })).not.toThrow()
    }
  })

  it('allows mutations from the same origin', () => {
    expect(() => assertSameOriginForCookieMutation({ method: 'POST', origin: requestOrigin, requestOrigin })).not.toThrow()
  })

  it('rejects mutations from another origin', () => {
    expect(() => assertSameOriginForCookieMutation({ method: 'POST', origin: 'http://evil.test', requestOrigin }))
      .toThrowError(ForbiddenError)
  })

  it('rejects mutations without an Origin header', () => {
    expect(() => assertSameOriginForCookieMutation({ method: 'DELETE', origin: undefined, requestOrigin }))
      .toThrowError(ForbiddenError)
  })
})
