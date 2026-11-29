import pg from 'pg'

export function createPool(connectionString: string, applicationName = 'udda'): pg.Pool {
  if (connectionString === '') {
    throw new Error('Database URL is not configured (NUXT_DATABASE_URL)')
  }

  // application_name makes connections per process visible in pg_stat_activity.
  return new pg.Pool({ connectionString, max: 10, application_name: applicationName })
}
