import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { contact, exportTable, file } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'

export async function findExportStatus(db: DrizzleExecutor, uuid: string): Promise<string | null> {
  const [row] = await db.select({ status: exportTable.status }).from(exportTable).where(eq(exportTable.uuid, uuid)).limit(1)
  return row?.status ?? null
}

/** Locks the export while it is still `created`: the second of two racing attempts waits, then sees it finished. */
export async function lockCreatedExport(db: DrizzleExecutor, uuid: string): Promise<boolean> {
  const rows = await db.select({ uuid: exportTable.uuid }).from(exportTable)
    .where(and(eq(exportTable.uuid, uuid), eq(exportTable.status, 'created')))
    .for('update')
  return rows.length === 1
}

/** Contact columns, read in one go (small tables). */
export async function findLiveContacts(db: DrizzleExecutor): Promise<Array<Record<string, string | null>>> {
  return db.select({ uuid: contact.uuid, firstName: contact.firstName, lastName: contact.lastName, email: contact.email, phone: contact.phone })
    .from(contact)
    .where(isNull(contact.deletedAt))
    .orderBy(asc(contact.lastName), asc(contact.firstName), asc(contact.uuid))
}

export async function insertExportFile(db: DrizzleExecutor, values: { uuid: string, key: string, uploaderUuid: string }): Promise<void> {
  await db.insert(file)
    .values({ uuid: values.uuid, name: 'contacts.csv', mimeType: 'text/csv', key: values.key, isUploadConfirmed: true, uploaderUuid: values.uploaderUuid })
    .onConflictDoNothing()
}

export async function completeExport(db: DrizzleExecutor, uuid: string, fileUuid: string): Promise<void> {
  await db.update(exportTable)
    .set({ status: 'succeeded', fileUuid, updatedAt: sql`(now() at time zone 'utc')` })
    .where(eq(exportTable.uuid, uuid))
}

export async function failExport(db: DrizzleExecutor, uuid: string, errorMessage: string): Promise<boolean> {
  const rows = await db.update(exportTable)
    .set({ status: 'failed', errorMessage, updatedAt: sql`(now() at time zone 'utc')` })
    .where(and(eq(exportTable.uuid, uuid), eq(exportTable.status, 'created')))
    .returning({ uuid: exportTable.uuid })
  return rows.length === 1
}
