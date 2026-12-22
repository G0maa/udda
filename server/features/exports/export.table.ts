import { pgTable, uuid, varchar, pgEnum } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { timestamps } from '../../db/columns'
import { file } from '../files/file.table'
import { user } from '../users/user.table'
import type { UserUuid } from '../../../layers/platform/shared/user.uuid'
import type { FileUuid } from '../files/file.uuid'
import type { ExportUuid } from './export.uuid'

export const exportStatus = pgEnum('export_status', ['created', 'succeeded', 'failed'])
export const exportType = pgEnum('export_type', ['contact_csv'])

export const exportTable = pgTable('export', {
  uuid: uuid().$type<ExportUuid>().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  ...timestamps,
  status: exportStatus().default('created').notNull(),
  type: exportType().notNull(),
  fileUuid: uuid('file_uuid').$type<FileUuid>().references(() => file.uuid),
  requestedByUserUuid: uuid('requested_by_user_uuid').$type<UserUuid>().notNull().references(() => user.uuid),
  errorMessage: varchar('error_message'),
})
