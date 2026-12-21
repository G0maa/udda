import type { z } from 'zod'
import type { ContactCreateSchema } from '~~/server/features/contacts/contact.schemas'
import type { DrizzleDb } from '../../../../db/drizzle'
import { createContactInTx } from '../../contact.create'

export async function createContact(db: DrizzleDb, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }> {
  return db.transaction(tx => createContactInTx(tx, input, actorUuid))
}
