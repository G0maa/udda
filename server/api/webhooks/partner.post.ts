import { defineEventHandler, getRequestHeader, useRuntimeConfig } from 'nuxt/server'
import { parseInboundEvent } from '~~/layers/platform/server/lib/inbound/inbox'
import { SIGNATURE_HEADER, verifyWebhookSignature } from '~~/layers/platform/server/lib/inbound/signature'
import { useDrizzle } from '../../db/drizzle'
import { receiveInboundEvent } from '../../features/inbound/use-cases/receive-inbound-event/receive-inbound-event.use-case'

/** Signed webhook: raw body → HMAC → inbox row + job in one transaction → 200 (duplicates too, so the partner stops retrying). */
export default defineEventHandler(async (event) => {
  try {
    const body = await event.req.text()
    verifyWebhookSignature({ secret: useRuntimeConfig().webhooks.partnerSecret, header: getRequestHeader(event, SIGNATURE_HEADER), body })
    const result = await receiveInboundEvent(useDrizzle(), parseInboundEvent(body), 'webhook')

    return { received: true, duplicate: result.duplicate }
  }
  catch (error) {
    return sendJsonApiError(event, error)
  }
})
