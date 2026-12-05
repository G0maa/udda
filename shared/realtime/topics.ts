import { hasAnyPermission } from '../../layers/platform/shared/utils/permissions'

export const realtimeTopics = {
  exportFinished: (userUuid: string) => `user.${userUuid}.export.finished`,
  searchSynced: (collection: string) => `search.${collection}.synced`,
}

/** Spec §6 topicsFor(user) for the app's own topics; feature layers add theirs (layers/notifications). */
export function topicsFor(user: { uuid: string, permissions: readonly string[] }): string[] {
  const topics: string[] = []

  if (hasAnyPermission(user.permissions, ['contact.export'])) {
    topics.push(realtimeTopics.exportFinished(user.uuid))
  }

  if (hasAnyPermission(user.permissions, ['contact.read'])) {
    topics.push(realtimeTopics.searchSynced('contacts'))
  }

  return topics
}
