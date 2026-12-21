import { contract } from '#shared/app.contract'

export type ApiClient = ReturnType<typeof createApiClient<typeof contract>>

export default defineNuxtPlugin(() => {
  const route = useRoute()
  // On /spa/** the browser authenticates with the OIDC access token only.
  const isBearerRoute = (): boolean => import.meta.client && route.path.startsWith('/spa/')

  const api: ApiClient = createApiClient(contract, {
    headers: async (): Promise<Record<string, string>> => {
      if (!isBearerRoute()) {
        return {}
      }

      const user = await (await useOidc()).getUser()

      return user === null ? {} : { authorization: `Bearer ${user.access_token}` }
    },
    credentials: () => (isBearerRoute() ? 'omit' : 'same-origin'),
  })

  return { provide: { api } }
})
