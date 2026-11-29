export const ROLES = ['web', 'worker', 'consumer'] as const

export type Role = typeof ROLES[number]

export function parseRole(value: string | undefined): Role {
  if (value === undefined || value === '') {
    return 'web'
  }

  const normalized = value.toLowerCase()

  if (!(ROLES as readonly string[]).includes(normalized)) {
    throw new Error(`Unknown ROLE "${value}". Expected one of: ${ROLES.join(', ')}`)
  }

  return normalized as Role
}
