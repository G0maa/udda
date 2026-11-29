import { useMutation, useQueryCache } from '@pinia/colada'
import type { ContactCreateInput, ContactUpdateInput } from '#shared/contract/contact'

/**
 * Invalidate the contact queries on success. The list reads Typesense, which the
 * sync job updates ~3 s after the commit, so a created contact can be missing from the refetched list.
 */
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
