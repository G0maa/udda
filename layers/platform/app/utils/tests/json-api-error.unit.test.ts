import { createORPCClient, ORPCError } from '@orpc/client'
import { oc } from '@orpc/contract'
import type { ContractRouterClient } from '@orpc/contract'
import type { JsonifiedClient } from '@orpc/openapi-client'
import { OpenAPILink } from '@orpc/openapi-client/fetch'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { decodeJsonApiError } from '../json-api-error'

const contract = {
  update: oc.route({ method: 'PATCH', path: '/things/{uuid}' }).input(z.object({ uuid: z.string(), name: z.string() })),
}

function clientRespondingWith(status: number, body: unknown) {
  const link = new OpenAPILink(contract, {
    url: 'http://test.local/api',
    fetch: async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
    customErrorResponseBodyDecoder: decodeJsonApiError,
  })

  return createORPCClient<JsonifiedClient<ContractRouterClient<typeof contract>>>(link)
}

describe('decodeJsonApiError', () => {
  it('turns a JSON:API body into a typed ORPCError', async () => {
    const body = { errors: [{ code: 'contact_email_taken', status: '400', detail: 'Email already in use' }] }
    const error = await clientRespondingWith(400, body).update({ uuid: '1', name: 'x' }).catch(caught => caught)

    expect(error).toBeInstanceOf(ORPCError)
    expect(error).toMatchObject({ code: 'contact_email_taken', status: 400, message: 'Email already in use', data: body })
  })

  it('ignores bodies that are not JSON:API errors', () => {
    expect(decodeJsonApiError({ message: 'nope' }, { status: 500 })).toBeNull()
  })
})
