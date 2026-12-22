import { pgTable, foreignKey, uuid, boolean, varchar, jsonb } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { MimeTypeValue } from '../../../layers/platform/server/lib/files/mime-type'
import { timestamps, timestamptzColumn } from '../../db/columns'
import { user } from '../users/user.table'
import type { UserUuid } from '../../../layers/platform/shared/user.uuid'
import type { FileUuid } from './file.uuid'

export const file = pgTable('file', {
  uuid: uuid().$type<FileUuid>().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  name: varchar().notNull(),
  mimeType: varchar('mime_type').$type<MimeTypeValue>().notNull(),
  isUploadConfirmed: boolean('is_upload_confirmed').default(false).notNull(),
  key: varchar().notNull(),
  variants: jsonb().$type<{ label: string }[]>().default([]).notNull(),
  ...timestamps,
  deletedAt: timestamptzColumn('deleted_at'),
  uploaderUuid: uuid('uploader_uuid').$type<UserUuid>(),
  blurHash: varchar('blur_hash'),
  isPublic: boolean('is_public').default(false).notNull(),
}, table => [
  foreignKey({
    columns: [table.uploaderUuid],
    foreignColumns: [user.uuid],
  }),
])
