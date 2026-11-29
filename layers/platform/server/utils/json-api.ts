import { type RequestEvent, setResponseStatus } from 'nuxt/server'
import type { JsonApiErrorBody } from '../../shared/json-api'
import { encodeErrorAsJsonApi } from '../lib/api/errors'

/** Writes a JSON:API error response for plain Nitro routes. Rethrows errors it does not know. */
export function sendJsonApiError(event: RequestEvent, error: unknown): JsonApiErrorBody {
  const encoded = encodeErrorAsJsonApi(error)

  if (encoded === null) {
    throw error
  }

  setResponseStatus(event, encoded.status)

  return encoded.body
}
