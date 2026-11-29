import { createORPCClient } from '@orpc/client'
import type { AnyContractRouter, ContractRouterClient } from '@orpc/contract'
import type { JsonifiedClient } from '@orpc/openapi-client'
import { OpenAPILink } from '@orpc/openapi-client/fetch'
import type { NuxtRequestEvent } from 'nuxt/app'
import { decodeJsonApiError } from './json-api-error'

export interface ApiClientOptions {
  /** Extra headers per request, e.g. a bearer token in the SPA auth variant. */
  headers?: () => Record<string, string> | Promise<Record<string, string>>
  /** Browser only: whether cookies are sent. Defaults to 'same-origin'. */
  credentials?: () => RequestCredentials
}

/**
 * Nitro's local fetch only stays in-process for string paths starting with "/". OpenAPILink
 * passes an absolute Request, which would fall back to a loopback HTTP call, so convert it.
 * h3 also spreads `init.headers`, which drops a Headers instance: pass a plain object.
 */
async function fetchInProcess(event: NuxtRequestEvent, request: Request): Promise<Response> {
  const url = new URL(request.url)
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'

  return event.fetch(`${url.pathname}${url.search}`, {
    method: request.method,
    headers: Object.fromEntries(request.headers),
    body: hasBody ? await request.arrayBuffer() : undefined,
  })
}

/** Must be called inside a Nuxt plugin (uses request composables). */
export function createApiClient<T extends AnyContractRouter>(
  contract: T,
  options: ApiClientOptions = {},
): JsonifiedClient<ContractRouterClient<T>> {
  const event = useRequestEvent()
  const origin = useRequestURL().origin
  const forwardedHeaders = import.meta.server ? useRequestHeaders(['cookie', 'authorization']) : {}

  const link = new OpenAPILink(contract, {
    url: `${origin}/api`,
    headers: async () => ({ ...forwardedHeaders, ...(await options.headers?.()) }),
    fetch: (request, init) =>
      import.meta.server && event !== undefined
        ? fetchInProcess(event, request)
        : globalThis.fetch(request, { ...init, credentials: options.credentials?.() ?? 'same-origin' }),
    customErrorResponseBodyDecoder: decodeJsonApiError,
  })

  return createORPCClient(link)
}
