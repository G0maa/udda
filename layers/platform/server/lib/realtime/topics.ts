import type { AuthUser } from '../auth/types'

export type TopicsResolver = (user: AuthUser) => string[]

const resolvers: TopicsResolver[] = []

/** Each resolver returns the topics a user may receive: the app and every feature layer add one. */
export function addRealtimeTopics(resolver: TopicsResolver): void {
  resolvers.push(resolver)
}

export function useRealtimeTopics(): TopicsResolver {
  return user => [...new Set(resolvers.flatMap(resolve => resolve(user)))]
}
