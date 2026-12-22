import { pgTable, index, foreignKey, uuid, boolean, varchar, unique, uniqueIndex } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import { timestamps } from '../../db/columns'
import { user } from './user.table'

export const role = pgTable('role', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  ...timestamps,
  name: varchar().notNull(),
  permissions: varchar().array().default([]).notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  isSystemAdmin: boolean('is_system_admin').default(false).notNull(),
}, table => [
  uniqueIndex('role_is_system_admin_idx').on(table.isSystemAdmin).where(sql`is_system_admin`),
  uniqueIndex('role_is_default_idx').on(table.isDefault).where(sql`is_default`),
  unique().on(table.name),
])

export const userRole = pgTable('user_role', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  userUuid: uuid('user_uuid').$type<UserUuid>().notNull(),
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
