interface JsonApiErrorBody { errors?: Array<{ detail?: string }> }

/** The API's own message: the first JSON:API `detail` of an oRPC client error (`decodeJsonApiError` puts the body in `data`). */
export function apiErrorMessage(error: unknown): string | null {
  const data = (error as { data?: JsonApiErrorBody } | null)?.data
  return data?.errors?.[0]?.detail ?? null
}
