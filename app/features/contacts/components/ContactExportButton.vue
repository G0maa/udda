<script setup lang="ts">
import { realtimeTopics } from '#shared/realtime/topics'

/** POST export → toast → the worker writes the CSV → SSE ping (store first, then ping) → fetch the export → download. */
const { $api } = useNuxtApp()
const { t } = useI18n()
const toast = useToast()
const showError = useApiErrorToast()
const hydrated = useHydrated()
const me = useMe()
const pending = ref<string | null>(null)

// Subscribed from the start (not after the POST): the stream opens lazily and a fast export could beat it.
useRealtime(() => (me.data.value ? realtimeTopics.exportFinished(me.data.value.uuid) : null), async (message) => {
  const data = (message as { data?: { exportUuid?: string } }).data
  if (data?.exportUuid !== pending.value) {
    return
  }
  pending.value = null
  try {
    const result = await $api.exports.get({ uuid: data!.exportUuid! })
    if (result.status === 'succeeded' && result.downloadUrl !== null) {
      toast.add({ title: t('contacts.export.ready'), color: 'success' })
      window.location.assign(result.downloadUrl)
    }
    else {
      toast.add({ title: t('contacts.export.failed'), description: result.errorMessage ?? undefined, color: 'error' })
    }
  }
  catch (error) {
    showError(error)
  }
})

async function start(): Promise<void> {
  try {
    const { exportUuid } = await $api.contacts.export()
    pending.value = exportUuid
    toast.add({ title: t('contacts.export.started') })
  }
  catch (error) {
    showError(error)
  }
}
</script>

<template>
  <UButton
    icon="i-lucide-download"
    color="neutral"
    variant="outline"
    :label="t('contacts.export.button')"
    :loading="pending !== null"
    :disabled="!hydrated"
    @click="start"
  />
</template>
