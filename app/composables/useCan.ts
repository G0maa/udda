/** Client-side permission check (UI only; the API enforces permissions itself). */
export function useCan(...required: string[]) {
  const me = useMe()

  return computed(() => hasAnyPermission(me.data.value?.permissions ?? [], required))
}
