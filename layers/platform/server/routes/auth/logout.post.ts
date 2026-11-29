import { defineEventHandler, setResponseStatus } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  await clearUserSession(event)
  setResponseStatus(event, 204)
  return null
})
