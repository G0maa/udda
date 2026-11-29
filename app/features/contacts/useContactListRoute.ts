import type { ContactListParams } from './contact.queries'

const one = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined)

/**
 * The overview's state lives in the URL query (`search`, `active`, `sort`, `page`), so a server render of the URL shows
 * the same list as the browser.
 */
export function useContactListRoute() {
  const route = useRoute()
  const router = useRouter()

  const params = computed<ContactListParams>(() => {
    const active = one(route.query.active)
    const sort = one(route.query.sort)
    const page = Number(one(route.query.page) ?? 1)
    return {
      search: one(route.query.search),
      isActive: active === 'true' || active === 'false' ? active : undefined,
      sort: sort === 'asc' || sort === 'desc' ? sort : undefined,
      page: Number.isInteger(page) && page > 0 ? page : 1,
    }
  })

  function update(changes: Partial<ContactListParams>): void {
    const next = { ...params.value, page: 1, ...changes }
    void router.replace({
      query: {
        search: next.search || undefined,
        active: next.isActive,
        sort: next.sort,
        page: next.page > 1 ? String(next.page) : undefined,
      },
    })
  }

  return { params, update }
}
