import { createError, defineEventHandler, readValidatedBody, setResponseStatus, useRuntimeConfig } from 'nuxt/server'
import { z } from 'zod'

const bodySchema = z.object({
  sub: z.string().min(1),
  email: z.string().email().nullable().default(null),
})

export default defineEventHandler(async (event) => {
  if (useRuntimeConfig().auth.testMode !== true) {
    throw createError({ status: 404, statusText: 'Not Found' })
  }

  const body = await readValidatedBody(event, bodySchema)
  await setUserSession(event, { user: { sub: body.sub, email: body.email } })
  setResponseStatus(event, 204)

  return null
})
