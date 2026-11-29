import { useQuery } from '@pinia/colada'

export function useMe() {
  const { $api } = useNuxtApp()
  return useQuery({ key: ['me'], query: () => $api.me.get() })
}
