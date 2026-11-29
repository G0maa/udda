import { useInfiniteQuery, useMutation, useQuery, useQueryCache } from '@pinia/colada'

const NOTIFICATIONS_KEY = ['notifications'] as const

/** Kept until invalidated: the SSE topic says when something changed (store first, then ping). */
export function useUnreadCount() {
  const { $notificationsApi } = useNuxtApp()
  return useQuery({
    key: [...NOTIFICATIONS_KEY, 'unread-count'],
    query: () => $notificationsApi.unreadCount(),
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useNotificationList(onlyUnread: Ref<boolean>, enabled: Ref<boolean>) {
  const { $notificationsApi } = useNuxtApp()
  return useInfiniteQuery({
    key: () => [...NOTIFICATIONS_KEY, 'list', { onlyUnread: onlyUnread.value }],
    initialPageParam: undefined as string | undefined,
    query: ({ pageParam }) => $notificationsApi.list({ limit: 20, key: pageParam, onlyUnread: onlyUnread.value ? 'true' : undefined }),
    getNextPageParam: lastPage => lastPage.meta.next,
    staleTime: Number.POSITIVE_INFINITY,
    enabled: () => enabled.value,
  })
}

function useNotificationMutation<TVars>(run: (vars: TVars) => Promise<unknown>) {
  const queryCache = useQueryCache()
  return useMutation({
    mutation: run,
    onSettled: () => queryCache.invalidateQueries({ key: [...NOTIFICATIONS_KEY] }),
  })
}

export function useMarkAsRead() {
  const { $notificationsApi } = useNuxtApp()
  return useNotificationMutation((notificationUuid: string) => $notificationsApi.markAsRead({ notificationUuid }))
}

export function useMarkAllAsRead() {
  const { $notificationsApi } = useNuxtApp()
  return useNotificationMutation(() => $notificationsApi.markAllAsRead())
}

export function useInvalidateNotifications(): () => Promise<unknown> {
  const queryCache = useQueryCache()
  return () => queryCache.invalidateQueries({ key: [...NOTIFICATIONS_KEY] })
}
