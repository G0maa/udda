import type { UserResolver } from './types'

let resolver: UserResolver | undefined

export function defineUserResolver(value: UserResolver): void {
  resolver = value
}

export function useUserResolver(): UserResolver {
  if (resolver === undefined) {
    throw new Error('No user resolver registered. Call defineUserResolver() in a Nitro plugin.')
  }

  return resolver
}
