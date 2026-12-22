import { pgTable, uuid, varchar, unique } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { timestamps, timestamptzColumn } from '../../db/columns'

export const user = pgTable('user', {
  uuid: uuid().default(sql`uuid_generate_v4()`).primaryKey().notNull(),
  userId: varchar('user_id').notNull(),
  ...timestamps,
  deletedAt: timestamptzColumn('deleted_at'),
  email: varchar().notNull(),
  firstName: varchar('first_name'),
  lastName: varchar('last_name'),
}, table => [
  unique().on(table.userId),
  unique().on(table.email),
])
