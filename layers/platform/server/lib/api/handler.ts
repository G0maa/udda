import { OpenAPIHandler } from '@orpc/openapi/fetch'
import { OpenAPIReferencePlugin } from '@orpc/openapi/plugins'
import type { Router } from '@orpc/server'
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4'
import { defineEventHandler, setResponseStatus } from 'nuxt/server'
import { encodeJsonApiError } from './errors'
import type { BaseContext } from './implement'

export const API_PREFIX = '/api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any contract: the app passes its own router
export function createApiHandler(router: Router<any, BaseContext>, info: { title: string, version: string }) {
  const handler = new OpenAPIHandler(router, {
    customErrorResponseBodyEncoder: encodeJsonApiError,
    plugins: [
      new OpenAPIReferencePlugin({
        schemaConverters: [new ZodToJsonSchemaConverter()],
        specPath: '/spec.json',
        docsPath: '/docs',
        docsProvider: 'scalar',
        specGenerateOptions: {
          info,
          servers: [{ url: API_PREFIX }],
          components: {
            securitySchemes: {
              bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
              cookieAuth: { type: 'apiKey', in: 'cookie', name: 'nuxt-auth-session' },
            },
          },
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        },
      }),
    ],
  })

  return defineEventHandler(async (event) => {
    const { matched, response } = await handler.handle(event.req, {
      prefix: API_PREFIX,
      context: { event },
    })

    if (matched) {
      return response
    }

    setResponseStatus(event, 404)
    return { errors: [{ code: 'not_found', status: '404', detail: 'Route not found' }] }
  })
}
