import { pgTable, foreignKey, uuid, timestamp, boolean, varchar, jsonb } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { MimeTypeValue } from '../../../layers/platform/server/lib/files/mime-type'
import { user } from '../users/user.table'

export const file = pgTable('file', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  name: varchar().notNull(),
  mimeType: varchar('mime_type').$type<MimeTypeValue>().notNull(),
  isUploadConfirmed: boolean('is_upload_confirmed').default(false).notNull(),
  key: varchar().notNull(),
  variants: jsonb().$type<{ label: string }[]>().default([]).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  uploaderUuid: uuid('uploader_uuid'),
  blurHash: varchar('blur_hash'),
  isPublic: boolean('is_public').default(false).notNull(),
}, table => [
  foreignKey({
    columns: [table.uploaderUuid],
    foreignColumns: [user.uuid],
  }),
])
