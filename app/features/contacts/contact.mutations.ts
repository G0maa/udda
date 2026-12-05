import { useMutation, useQueryCache } from '@pinia/colada'
import type { ContactCreateInput, ContactUpdateInput } from '#shared/contract/contact'

/** The list refetched here can predate the search sync; `useContactList` refetches again when the sync lands. */
function useContactMutation<TVars, TResult>(run: (vars: TVars) => Promise<TResult>) {
  const queryCache = useQueryCache()
  return useMutation({
    mutation: run,
    onSuccess: () => queryCache.invalidateQueries({ key: ['contacts'] }),
  })
}

export function useCreateContact() {
  const { $api } = useNuxtApp()
  return useContactMutation((input: ContactCreateInput) => $api.contacts.create(input))
}

export function useUpdateContact() {
  const { $api } = useNuxtApp()
  return useContactMutation((input: ContactUpdateInput & { uuid: string }) => $api.contacts.update(input))
}

export function useDeleteContact() {
  const { $api } = useNuxtApp()
  return useContactMutation((uuid: string) => $api.contacts.delete({ uuid }))
}
