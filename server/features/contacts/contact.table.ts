import { pgTable, index, foreignKey, uuid, boolean, varchar, integer, jsonb } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { AddressDto } from '../../../shared/schemas/address.schema'
import type { MonetaryDto } from '../../../shared/schemas/monetary.schema'
import { isoDate, utcTimestamp } from '../../db/columns'
import { file } from '../files/file.table'

export const contact = pgTable('contact', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  createdAt: utcTimestamp('created_at').default(sql`now()`).notNull(),
  updatedAt: utcTimestamp('updated_at').default(sql`now()`).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  firstName: varchar('first_name'),
  lastName: varchar('last_name'),
  email: varchar(),
  phone: varchar(),
  fileUuid: uuid('file_uuid'),
  deletedAt: utcTimestamp('deleted_at'),
  discount: integer(),
  avatarUuid: uuid('avatar_uuid'),
  birthDate: isoDate('birth_date'),
  balance: jsonb().$type<MonetaryDto>(),
  address: jsonb().$type<AddressDto>(),
}, table => [
  index('contact_updated_at_idx').on(table.updatedAt),
  index('contact_deleted_at_idx').on(table.deletedAt),
  foreignKey({
    columns: [table.fileUuid],
    foreignColumns: [file.uuid],
  }),
  foreignKey({
    columns: [table.avatarUuid],
    foreignColumns: [file.uuid],
  }),
])
