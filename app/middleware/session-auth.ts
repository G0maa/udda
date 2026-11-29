export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession()

  if (!loggedIn.value) {
    return navigateTo(`/auth/zitadel?returnTo=${encodeURIComponent(to.fullPath)}`, { external: true })
  }
})
