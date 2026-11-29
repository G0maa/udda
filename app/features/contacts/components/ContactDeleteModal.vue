<script setup lang="ts">
import { useDeleteContact } from '../contact.mutations'

const props = defineProps<{ contact: { uuid: string, name: string } | null }>()
const emit = defineEmits<{ deleted: [] }>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const toast = useToast()
const showError = useApiErrorToast()
const remove = useDeleteContact()

async function confirm(): Promise<void> {
  try {
    await remove.mutateAsync(props.contact!.uuid)
    toast.add({ title: t('contacts.toast.deleted', { name: props.contact!.name }), color: 'success' })
    open.value = false
    emit('deleted')
  }
  catch (error) {
    showError(error)
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('contacts.delete.title')"
    :description="t('contacts.delete.description', { name: props.contact?.name ?? '' })"
  >
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :label="t('common.cancel')"
          @click="open = false"
        />
        <UButton
          color="error"
          :label="t('contacts.actions.delete')"
          :loading="remove.isLoading.value"
          @click="confirm"
        />
      </div>
    </template>
  </UModal>
</template>
