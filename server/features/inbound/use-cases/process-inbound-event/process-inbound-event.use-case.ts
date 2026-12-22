import { createNotification } from '@udda/notifications/server/use-cases/create-notification/create-notification.use-case'
import { sql } from 'drizzle-orm'
import { type InboundEvent, InvalidInboundEventError } from '~~/layers/platform/server/lib/inbound/inbox'
import { type DrizzleDb, type DrizzleTx, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { contactCreated } from '../../../contacts/contact.events'
import { insertContact } from '../../../contacts/contact.repository'
import { PARTNER_CONTACT_CREATED, PartnerContactCreatedSchema } from './partner-events'

export type ProcessOutcome = 'processed' | 'ignored' | 'already-processed'

async function handle(tx: DrizzleTx, event: InboundEvent): Promise<'processed' | 'ignored'> {
  switch (event.type) {
    case PARTNER_CONTACT_CREATED: {
      const parsed = PartnerContactCreatedSchema.safeParse(event.data)
      if (!parsed.success) {
        throw new InvalidInboundEventError(`Invalid ${event.type} data: ${parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`)
      }
      const data = parsed.data
      // Repeats create-contact on purpose: each use case changes on its own.
      const uuid = await insertContact(tx, { ...data, email: data.email?.toLocaleLowerCase() ?? null })
      await events.emit(contactCreated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: null, subjectId: uuid })
      await createNotification(tx, { type: 'partner.contact.created', meta: { contactUuid: uuid, name: [data.firstName, data.lastName].filter(Boolean).join(' '), inboundEventId: event.id }, createdByUserUuid: null })
      return 'processed'
    }
    default:
      return 'ignored'
  }
}

/** Worker: the inbox row is locked, handled and marked processed in one transaction, so a retry does nothing twice. */
export async function processInboundEvent(db: DrizzleDb, inboundEventUuid: string): Promise<ProcessOutcome> {
  return db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ payload: InboundEvent, processed_at: string | null }>(
      sql`SELECT payload, processed_at FROM platform.inbound_event WHERE uuid = ${inboundEventUuid} FOR UPDATE`,
    )
    const row = rows[0]

    if (row == null) {
      throw new Error(`Inbound event ${inboundEventUuid} not found`)
    }

    if (row.processed_at != null) {
      return 'already-processed'
    }

    const outcome = await handle(tx, row.payload)
    await tx.execute(sql`UPDATE platform.inbound_event SET processed_at = now() WHERE uuid = ${inboundEventUuid}`)

    return outcome
  })
}
