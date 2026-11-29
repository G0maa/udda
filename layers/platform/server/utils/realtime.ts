import { createHub, type Hub } from '../lib/realtime/hub'

let hub: Hub | undefined

export function useRealtimeHub(): Hub {
  hub ??= createHub()
  return hub
}
