import { pgTable, uuid, varchar, pgEnum } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { utcTimestamp } from '../../db/columns'
import { file } from '../files/file.table'
import { user } from '../users/user.table'

export const exportStatus = pgEnum('export_status', ['created', 'succeeded', 'failed'])
export const exportType = pgEnum('export_type', ['contact_csv'])

export const exportTable = pgTable('export', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  createdAt: utcTimestamp('created_at').default(sql`now()`).notNull(),
  updatedAt: utcTimestamp('updated_at').default(sql`now()`).notNull(),
  status: exportStatus().default('created').notNull(),
  type: exportType().notNull(),
  fileUuid: uuid('file_uuid').references(() => file.uuid),
  requestedByUserUuid: uuid('requested_by_user_uuid').notNull().references(() => user.uuid),
  errorMessage: varchar('error_message'),
})
