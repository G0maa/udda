import { pgTable, varchar } from 'drizzle-orm/pg-core'
import { timestamptzColumn } from '../../db/columns'

export const typesenseSync = pgTable('typesense_sync', {
  collection: varchar().primaryKey().notNull(),
  lastSyncedAt: timestamptzColumn('last_synced_at').notNull(),
})
