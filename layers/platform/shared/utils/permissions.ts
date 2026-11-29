/** A role with this permission passes every permission check. */
export const ALL_PERMISSIONS = 'all_permissions'

export function hasAnyPermission(granted: readonly string[], required: readonly string[]): boolean {
  if (required.length === 0 || granted.includes(ALL_PERMISSIONS)) {
    return true
  }

  return required.some(permission => granted.includes(permission))
}
