<script setup lang="ts">
/** Sidebar navigation + header with the page title (`definePageMeta({ title })`, an i18n key). Feature layers fill `actions`. */
const route = useRoute()
const { t } = useI18n()
const title = computed(() => (route.meta.title ? t(String(route.meta.title)) : ''))
</script>

<template>
  <div class="flex min-h-screen">
    <aside class="w-56 shrink-0 border-r border-default p-4">
      <AppNavigation />
    </aside>
    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex items-center justify-between border-b border-default px-6 py-3">
        <h1 class="text-lg font-semibold">
          {{ title }}
        </h1>
        <div class="flex items-center gap-2">
          <slot name="actions" />
        </div>
      </header>
      <main class="flex-1 p-6">
        <slot />
      </main>
    </div>
  </div>
</template>
