import { ORPCError } from '@orpc/server'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ForbiddenError, NotFoundApiError, UnauthenticatedError } from '../../errors'
import { encodeErrorAsJsonApi, encodeJsonApiError, toORPCError } from '../errors'

describe('toORPCError', () => {
  it('converts platform API errors', () => {
    const converted = toORPCError(new UnauthenticatedError('Login first'))

    expect(converted).toBeInstanceOf(ORPCError)
    expect(converted).toMatchObject({ code: 'unauthenticated', status: 401, message: 'Login first' })
  })

  it('passes other errors through unchanged', () => {
    const original = new Error('boom')
    expect(toORPCError(original)).toBe(original)
  })
})

describe('encodeJsonApiError', () => {
  it('encodes a platform error as a JSON:API error', () => {
    const error = toORPCError(new ForbiddenError('Nope')) as ORPCError<string, unknown>

    expect(encodeJsonApiError(error)).toEqual({
      errors: [{ code: 'forbidden', status: '403', detail: 'Nope' }],
    })
  })

  it('lowercases built-in oRPC codes', () => {
    expect(encodeJsonApiError(new ORPCError('NOT_FOUND', { message: 'Missing' }))).toEqual({
      errors: [{ code: 'not_found', status: '404', detail: 'Missing' }],
    })
  })

  it('encodes validation issues with JSON pointers', () => {
    const error = new ORPCError('BAD_REQUEST', {
      message: 'Input validation failed',
      data: {
        issues: [
          { message: 'Required', path: ['name'] },
          { message: 'Invalid email', path: ['contacts', 0, { key: 'email' }] },
        ],
      },
    })

    expect(encodeJsonApiError(error)).toEqual({
      errors: [
        { code: 'validation_error', status: '400', detail: 'Required', source: { pointer: '/name' } },
        { code: 'validation_error', status: '400', detail: 'Invalid email', source: { pointer: '/contacts/0/email' } },
      ],
    })
  })
})

describe('encodeErrorAsJsonApi', () => {
  it('encodes platform errors', () => {
    expect(encodeErrorAsJsonApi(new ForbiddenError('Nope'))).toEqual({
      status: 403,
      body: { errors: [{ code: 'forbidden', status: '403', detail: 'Nope' }] },
    })
  })

  it('encodes zod errors as validation errors', () => {
    const result = z.object({ uuid: z.uuid() }).safeParse({ uuid: 'x' })

    expect(encodeErrorAsJsonApi(result.error)).toEqual({
      status: 400,
      body: { errors: [{ code: 'validation_error', status: '400', detail: expect.any(String), source: { pointer: '/uuid' } }] },
    })
  })

  it('returns null for unknown errors', () => {
    expect(encodeErrorAsJsonApi(new Error('boom'))).toBeNull()
  })
})

class WidgetNotFoundError extends NotFoundApiError {
  readonly code = 'widget_not_found'
  readonly meta = undefined

  constructor() {
    super('Widget not found')
  }
}

describe('api-error classes', () => {
  it('encodes a platform error subclass in the JSON:API wire format', () => {
    const mapped = toORPCError(new WidgetNotFoundError())

    expect(mapped).toBeInstanceOf(ORPCError)
    expect(encodeJsonApiError(mapped as ORPCError<string, unknown>)).toEqual({
      errors: [{ code: 'widget_not_found', status: '404', detail: 'Widget not found' }],
    })
    expect((mapped as ORPCError<string, unknown>).status).toBe(404)
  })

  it('keeps the platform errors on one hierarchy', () => {
    expect(new ForbiddenError()).toBeInstanceOf(Error)
    expect(new ForbiddenError().toJsonApiError()).toMatchObject({ status: 403, errors: [{ code: 'forbidden', status: '403' }] })
  })

  it('encodes a platform error subclass for plain Nitro routes', () => {
    expect(encodeErrorAsJsonApi(new WidgetNotFoundError())).toEqual({
      status: 404,
      body: { errors: [{ code: 'widget_not_found', status: '404', detail: 'Widget not found' }] },
    })
  })

  it('keeps meta in the encoded error', () => {
    class ThingNotFound extends NotFoundApiError {
      readonly code = 'thing_not_found'
      readonly meta = { uuid: 'u-1' }
      constructor() { super('Thing u-1 not found') }
    }

    expect(encodeErrorAsJsonApi(new ThingNotFound())).toEqual({
      status: 404,
      body: { errors: [{ code: 'thing_not_found', status: '404', detail: 'Thing u-1 not found', meta: { uuid: 'u-1' } }] },
    })
  })
})
