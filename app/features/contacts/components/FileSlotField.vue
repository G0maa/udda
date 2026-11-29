<script setup lang="ts">
import type { FileSlot } from '../contactForm'

/**
 * Nuxt UI 4.11's UFileUpload holds a new `File` only, so the contact's current file is shown next to it
 * (name or image + remove) and the picker appears once the slot is empty.
 */
const props = defineProps<{ label: string, name: string, accept?: string, image?: boolean }>()
const slot = defineModel<FileSlot>({ required: true })
const { t } = useI18n()

const existing = computed(() => (slot.value !== null && !(slot.value instanceof File) ? slot.value : null))
const picked = computed({
  get: () => (slot.value instanceof File ? slot.value : null),
  set: (file: File | null | undefined) => { slot.value = file ?? null },
})
</script>

<template>
  <UFormField
    :label="props.label"
    :name="props.name"
  >
    <div
      v-if="existing"
      class="flex items-center gap-3"
    >
      <UAvatar
        v-if="props.image && existing.url"
        :src="existing.url"
        :alt="existing.name"
        size="lg"
      />
      <span class="text-sm">{{ existing.name }}</span>
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        :aria-label="t('contacts.form.removeFile', { name: existing.name })"
        @click="slot = null"
      />
    </div>
    <UFileUpload
      v-else
      v-model="picked"
      :accept="props.accept"
      :label="t('contacts.form.dropFile')"
      layout="list"
      class="w-full"
    />
  </UFormField>
</template>
