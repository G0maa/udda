import { pgTable, uuid, timestamp, varchar, unique } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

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
