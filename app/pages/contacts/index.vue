<script setup lang="ts">
import type { ContactIndexItemDto } from '~/features/contacts/contact.types'
import { PERMISSIONS } from '#shared/app.permissions'
import ContactDeleteModal from '~/features/contacts/components/ContactDeleteModal.vue'
import ContactExportButton from '~/features/contacts/components/ContactExportButton.vue'
import ContactFormModal from '~/features/contacts/components/ContactFormModal.vue'
import ContactTable from '~/features/contacts/components/ContactTable.vue'

definePageMeta({ layout: 'dashboard', title: 'contacts.title', middleware: ['session-auth'] })

const { t } = useI18n()
const hydrated = useHydrated()
const canCreate = useCan(PERMISSIONS.CONTACT_CREATE)
const canExport = useCan(PERMISSIONS.CONTACT_EXPORT)

const formOpen = ref(false)
const editing = ref<string | null>(null)
const deleteOpen = ref(false)
const deleting = ref<ContactIndexItemDto | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}
function openEdit(uuid: string): void {
  editing.value = uuid
  formOpen.value = true
}
function openDelete(contact: ContactIndexItemDto): void {
  deleting.value = contact
  deleteOpen.value = true
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex justify-end gap-2">
      <ContactExportButton v-if="canExport" />
      <UButton
        v-if="canCreate"
        icon="i-lucide-plus"
        :label="t('contacts.actions.new')"
        :disabled="!hydrated"
        @click="openCreate"
      />
    </div>
    <ContactTable
      link-to-detail
      @edit="openEdit"
      @delete="openDelete"
    />
    <ContactFormModal
      v-model:open="formOpen"
      :contact-uuid="editing"
    />
    <ContactDeleteModal
      v-model:open="deleteOpen"
      :contact="deleting"
    />
  </div>
</template>
