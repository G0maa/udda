import { pgTable, timestamp, varchar } from 'drizzle-orm/pg-core'

export const typesenseSync = pgTable('typesense_sync', {
  collection: varchar().primaryKey().notNull(),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true, mode: 'string' }).notNull(),
})
