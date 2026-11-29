import { ORPCError } from '@orpc/server'
import type { JsonApiErrorBody, JsonApiErrorItem } from '../../../shared/json-api'
import { ApiError, JsonApiError } from '../errors'

export type { JsonApiErrorBody, JsonApiErrorItem }

interface ValidationIssue {
  message: string
  path?: ReadonlyArray<PropertyKey | { key: PropertyKey }>
}

export function toORPCError(error: unknown): unknown {
  if (error instanceof ApiError) {
    const body = error.toJsonApiError()
    return new ORPCError(error.code, { status: body.status, message: error.detail ?? error.code, data: body, cause: error })
  }

  return error
}

/** `JsonApiError` items carry `meta: undefined`; the JSON round trip drops it. */
function toBody(error: JsonApiError): JsonApiErrorBody {
  return JSON.parse(JSON.stringify({ errors: error.errors })) as JsonApiErrorBody
}

function extractIssues(data: unknown): ValidationIssue[] {
  if (typeof data !== 'object' || data === null || !('issues' in data) || !Array.isArray(data.issues)) {
    return []
  }

  return data.issues as ValidationIssue[]
}

function toPointer(path: ValidationIssue['path']): string {
  const segments = (path ?? []).map(segment =>
    typeof segment === 'object' && segment !== null ? String(segment.key) : String(segment),
  )

  return `/${segments.join('/')}`
}

function validationErrors(issues: ValidationIssue[], status: string): JsonApiErrorItem[] {
  return issues.map(issue => ({
    code: 'validation_error',
    status,
    detail: issue.message,
    source: { pointer: toPointer(issue.path) },
  }))
}

export function encodeJsonApiError(error: ORPCError<string, unknown>): JsonApiErrorBody {
  if (error.data instanceof JsonApiError) {
    return toBody(error.data)
  }

  const status = String(error.status)
  const issues = extractIssues(error.data)

  if (issues.length > 0) {
    return { errors: validationErrors(issues, status) }
  }

  return {
    errors: [{ code: error.code.toLowerCase(), status, detail: error.message }],
  }
}

/** For plain Nitro routes (no oRPC): api-error errors and zod errors. Unknown errors return null. */
export function encodeErrorAsJsonApi(error: unknown): { status: number, body: JsonApiErrorBody } | null {
  if (error instanceof ApiError) {
    const body = error.toJsonApiError()
    return { status: body.status, body: toBody(body) }
  }

  const issues = extractIssues(error)

  if (issues.length > 0) {
    return { status: 400, body: { errors: validationErrors(issues, '400') } }
  }

  return null
}
