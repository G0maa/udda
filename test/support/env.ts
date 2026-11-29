export const TEST_DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda'

/** The seeded test users. */
export const USERS = {
  admin: { sub: 'test-admin', email: 'test-admin@udda.local' },
  viewer: { sub: 'test-viewer', email: 'test-viewer@udda.local' },
} as const
