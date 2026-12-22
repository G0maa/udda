<script setup lang="ts">
import { PERMISSIONS } from '#shared/app.permissions'

const route = useRoute()
const me = useMe()

// The bell needs the cookie session and SSE: not on the bearer SPA variant.
const isCookieRoute = computed(() => !route.path.startsWith('/spa/'))
// Without the permission its server-side query fails, and a failed SSR query fails the whole page.
const canReadNotifications = useCan(PERMISSIONS.NOTIFICATION_READ_OWN)
</script>

<template>
  <AppShell>
    <template #actions>
      <NotificationCenter
        v-if="isCookieRoute && canReadNotifications && me.data.value != null"
        :user-uuid="me.data.value.uuid"
      />
    </template>
    <slot />
  </AppShell>
</template>
