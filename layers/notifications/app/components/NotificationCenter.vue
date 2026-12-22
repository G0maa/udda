<script setup lang="ts">
import { notificationTopics } from '../../shared/notifications.topics'

/** Bell with unread dot and a popover (All / Unread, keyset "load more"), pinged over SSE (cookie sessions only). */
const props = defineProps<{ userUuid: string }>()
const { t, locale } = useI18n()

const open = ref(false)
const tab = ref<'all' | 'unread'>('all')
const onlyUnread = computed(() => tab.value === 'unread')

const unreadCount = useUnreadCount()
const list = useNotificationList(onlyUnread, open)
const markAsRead = useMarkAsRead()
const markAllAsRead = useMarkAllAsRead()
const invalidate = useInvalidateNotifications()

const hasUnread = computed(() => (unreadCount.data.value?.amount ?? 0) > 0)
const notifications = computed(() => list.data.value?.pages.flatMap(page => page.items) ?? [])
const tabs = computed(() => [
  { label: t('notifications.tabs.all'), value: 'all' },
  { label: t('notifications.tabs.unread'), value: 'unread' },
])

// Store first, then ping: the message only says "refetch".
useRealtime(() => notificationTopics.created(props.userUuid), () => invalidate())
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end' }"
  >
    <div class="relative">
      <UButton
        icon="i-lucide-bell"
        color="neutral"
        variant="ghost"
        :aria-label="t('notifications.open')"
      />
      <span
        v-if="hasUnread"
        data-testid="notifications-unread-dot"
        class="pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-error"
      />
    </div>

    <template #content>
      <div class="flex w-96 flex-col gap-2 p-3">
        <div class="flex items-center justify-between">
          <span class="font-semibold">{{ t('notifications.title') }}</span>
          <UButton
            size="xs"
            variant="link"
            :disabled="!hasUnread"
            :loading="markAllAsRead.isLoading.value"
            @click="markAllAsRead.mutate()"
          >
            {{ t('notifications.markAllAsRead') }}
          </UButton>
        </div>
        <UTabs
          v-model="tab"
          :items="tabs"
          :content="false"
          size="xs"
        />
        <p
          v-if="list.status.value === 'success' && notifications.length === 0"
          class="py-6 text-center text-sm text-muted"
        >
          {{ t('notifications.empty') }}
        </p>
        <ul class="flex max-h-96 flex-col overflow-y-auto">
          <li
            v-for="notification in notifications"
            :key="notification.notificationUuid"
            class="flex items-start gap-2 border-b border-default py-2 last:border-b-0"
          >
            <span
              class="mt-1.5 size-2 shrink-0 rounded-full"
              :class="notification.readAt === null ? 'bg-primary' : 'bg-transparent'"
            />
            <div class="min-w-0 flex-1">
              <p class="text-sm">
                {{ notification.message }}
              </p>
              <p class="text-xs text-muted">
                {{ relativeTime(notification.createdAt, locale) }}
              </p>
            </div>
            <UButton
              v-if="notification.readAt === null"
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-check"
              :aria-label="t('notifications.markAsRead')"
              @click="markAsRead.mutate(notification.notificationUuid)"
            />
          </li>
        </ul>
        <UButton
          v-if="list.hasNextPage.value"
          variant="soft"
          block
          :loading="list.isLoading.value"
          @click="list.loadNextPage()"
        >
          {{ t('notifications.loadMore') }}
        </UButton>
      </div>
    </template>
  </UPopover>
</template>
