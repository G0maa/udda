import { pgTable, uuid, integer, varchar, jsonb, primaryKey } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { timestamptzColumn } from '../db/columns'

export const domainEventLog = pgTable('domain_event_log', {
  createdAt: timestamptzColumn('created_at').default(sql`now()`).notNull(),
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
