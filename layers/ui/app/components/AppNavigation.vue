<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const { t } = useI18n()
const items = computed<NavigationMenuItem[]>(() => [
  { label: t('nav.contacts'), icon: 'i-lucide-users', to: '/contacts' },
])
</script>

<template>
  <UNavigationMenu
    orientation="vertical"
    :items="items"
  />
</template>
