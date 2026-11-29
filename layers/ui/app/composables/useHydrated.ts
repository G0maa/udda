/**
 * False during SSR and until the component is mounted. Controls that send a request are disabled until then:
 * a click on server-rendered markup before hydration has no handler and is lost.
 */
export function useHydrated(): Readonly<Ref<boolean>> {
  const hydrated = ref(false)
  onMounted(() => {
    hydrated.value = true
  })
  return readonly(hydrated)
}
