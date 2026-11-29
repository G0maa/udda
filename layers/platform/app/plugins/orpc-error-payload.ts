import { ORPCError } from '@orpc/client'

/**
 * A query that fails during SSR keeps its ORPCError in the Pinia Colada state; Nuxt's payload (devalue) cannot
 * serialise the class, so it travels as its fields and is rebuilt in the browser (Pinia Colada's Nuxt docs).
 */
export default definePayloadPlugin(() => {
  definePayloadReducer('ORPCError', value => value instanceof ORPCError && [value.code, value.status, value.message, value.data])
  definePayloadReviver('ORPCError', ([code, status, message, data]: [string, number, string, unknown]) => new ORPCError(code, { status, message, data }))
})
