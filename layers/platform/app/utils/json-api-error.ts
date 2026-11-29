import { ORPCError } from '@orpc/client'
import { isJsonApiErrorBody, type JsonApiErrorBody } from '../../shared/json-api'

/** `customErrorResponseBodyDecoder` for OpenAPILink: the server answers errors in JSON:API format. */
export function decodeJsonApiError(body: unknown, response: { status: number }): ORPCError<string, JsonApiErrorBody> | null {
  if (!isJsonApiErrorBody(body)) {
    return null
  }

  const [first] = body.errors

  return new ORPCError(first!.code, {
    status: response.status,
    message: first!.detail ?? first!.code,
    data: body,
  })
}
