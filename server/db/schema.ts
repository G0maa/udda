// Udda's database schema.
import { pgTable, index, foreignKey, uuid, timestamp, boolean, varchar, integer, jsonb, unique, uniqueIndex, primaryKey, pgEnum } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { AddressDto } from '../../shared/contract/address'
import type { MonetaryDto } from '../../shared/contract/monetary'
import type { MimeTypeValue } from '../../layers/platform/server/lib/files/mime-type'
import { isoDate, utcTimestamp } from './columns'
import { defineNotificationTables } from '@udda/notifications/server/db/schema'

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

export const role = pgTable('role', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  createdAt: timestamp('created_at', { precision: 3, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { precision: 3, mode: 'string' }).defaultNow().notNull(),
  name: varchar().notNull(),
  permissions: varchar().array().default([]).notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  isSystemAdmin: boolean('is_system_admin').default(false).notNull(),
}, table => [
  uniqueIndex('role_is_system_admin_idx').on(table.isSystemAdmin).where(sql`is_system_admin`),
  uniqueIndex('role_is_default_idx').on(table.isDefault).where(sql`is_default`),
  unique().on(table.name),
])

export const typesenseSync = pgTable('typesense_sync', {
  collection: varchar().primaryKey().notNull(),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true, mode: 'string' }).notNull(),
})

export const userRole = pgTable('user_role', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  userUuid: uuid('user_uuid').notNull(),
  roleUuid: uuid('role_uuid').notNull(),
}, table => [
  index('user_role_role_uuid_idx').on(table.roleUuid),
  foreignKey({
    columns: [table.userUuid],
    foreignColumns: [user.uuid],
  }),
  foreignKey({
    columns: [table.roleUuid],
    foreignColumns: [role.uuid],
  }),
  unique().on(table.userUuid, table.roleUuid),
])

export const user = pgTable('user', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  userId: varchar('user_id').notNull(),
  createdAt: timestamp('created_at', { precision: 3, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { precision: 3, mode: 'string' }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { precision: 3, mode: 'string' }),
  email: varchar().notNull(),
  firstName: varchar('first_name'),
  lastName: varchar('last_name'),
}, table => [
  unique().on(table.userId),
  unique().on(table.email),
])

export const domainEventLog = pgTable('domain_event_log', {
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  uuid: uuid().default(sql`uuid_generate_v4()`).notNull(),
  version: integer().notNull(),
  source: varchar().notNull(),
  type: varchar().notNull(),
  content: jsonb().notNull(),
  userUuid: uuid('user_uuid'),
  traceId: varchar('trace_id'),
  subjectType: varchar('subject_type'),
  subjectId: uuid('subject_id'),
}, table => [
  primaryKey({ columns: [table.createdAt, table.uuid] }),
])

// The notifications layer owns these table definitions; the app owns the user table and the migrations.
export const notificationTables = defineNotificationTables({ userUuid: user.uuid })
export const { notification, userNotification } = notificationTables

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
