export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) {
    return
  }

  const oidc = await useOidc()
  const user = await oidc.getUser()

  if (user === null || user.expired === true) {
    await oidc.signinRedirect({ state: to.fullPath })
    return abortNavigation()
  }
})
