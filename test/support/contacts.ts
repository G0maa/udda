import type pg from 'pg'
import { createSearchClient } from '../../layers/platform/server/lib/search/client'

export const searchClient = createSearchClient({
  url: process.env.NUXT_SEARCH_URL ?? 'http://localhost:58108',
  apiKey: process.env.NUXT_SEARCH_API_KEY ?? 'udda-typesense-key',
})

/** Removes test contacts everywhere they end up: rows, their domain events and their search documents. */
export async function deleteContacts(pool: pg.Pool, uuids: string[]): Promise<void> {
  if (uuids.length === 0) {
    return
  }
  await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [uuids])
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [uuids])
  try {
    await searchClient.collections('contacts').documents().delete({ filter_by: `id:[${uuids.map(uuid => `\`${uuid}\``).join(',')}]` })
  }
  catch {
    // No alias yet: nothing was synced.
  }
}
