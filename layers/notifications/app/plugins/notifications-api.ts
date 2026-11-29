import { notificationContract } from '../../shared/contract'

export type NotificationsApiClient = ReturnType<typeof createApiClient<typeof notificationContract>>

/** The layer's own typed client (cookie session only). */
export default defineNuxtPlugin(() => {
  const notificationsApi: NotificationsApiClient = createApiClient(notificationContract)

  return { provide: { notificationsApi } }
})
