import { hasAnyPermission } from '../../layers/platform/shared/utils/permissions'
import { PERMISSIONS } from '../app.permissions'

export const realtimeTopics = {
  exportFinished: (userUuid: string) => `user.${userUuid}.export.finished`,
  searchSynced: (collection: string) => `search.${collection}.synced`,
}

/** Spec §6 topicsFor(user) for the app's own topics; feature layers add theirs (layers/notifications). */
export function topicsFor(user: { uuid: string, permissions: readonly string[] }): string[] {
  const topics: string[] = []

  if (hasAnyPermission(user.permissions, [PERMISSIONS.CONTACT_EXPORT])) {
    topics.push(realtimeTopics.exportFinished(user.uuid))
  }

  if (hasAnyPermission(user.permissions, [PERMISSIONS.CONTACT_READ])) {
    topics.push(realtimeTopics.searchSynced('contacts'))
  }

  return topics
}
