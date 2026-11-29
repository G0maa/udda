import type { PiniaColadaOptions } from '@pinia/colada'

// 5 s fresh, no refetch on window focus, no retry.
export default {
  queryOptions: { staleTime: 5_000, refetchOnWindowFocus: false },
} satisfies PiniaColadaOptions
