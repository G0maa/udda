<script setup lang="ts">
import type { AddressDto } from '#shared/schemas/address.schema'
import { formatMoney } from '#shared/value-objects/money'
import { PERMISSIONS } from '#shared/app.permissions'
import ContactDeleteModal from '~/features/contacts/components/ContactDeleteModal.vue'
import ContactFormModal from '~/features/contacts/components/ContactFormModal.vue'
import { useContactDetail } from '~/features/contacts/contact.queries'

definePageMeta({ layout: 'dashboard', title: 'contacts.detail.title', middleware: ['session-auth'] })

const route = useRoute()
const { $api } = useNuxtApp()
const { t, locale } = useI18n()
const showError = useApiErrorToast()
const hydrated = useHydrated()
const canUpdate = useCan(PERMISSIONS.CONTACT_UPDATE)
const canDelete = useCan(PERMISSIONS.CONTACT_DELETE)

const uuid = computed(() => String(route.params.contactUuid))
const detail = useContactDetail(uuid)
const contact = computed(() => detail.data.value)
const name = computed(() => [contact.value?.firstName, contact.value?.lastName].filter(Boolean).join(' '))
const formOpen = ref(false)
const deleteOpen = ref(false)

function formatAddress(address: AddressDto | null): string {
  if (address === null) {
    return ''
  }
  const street = [address.streetName, address.streetNumber, address.unit].filter(Boolean).join(' ')
  const city = [address.postalCode, address.city].filter(Boolean).join(' ')
  return [street, city, address.country].filter(Boolean).join(', ')
}

// Birth dates are calendar dates: format them in UTC so no time zone shifts the day.
const formatDate = (iso: string) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

async function downloadFile(fileUuid: string): Promise<void> {
  try {
    window.open((await $api.files.download({ fileUuid })).url, '_blank', 'noopener')
  }
  catch (error) {
    showError(error)
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <UButton
      to="/contacts"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="link"
      :label="t('common.back')"
      class="self-start"
    />
    <UAlert
      v-if="detail.error.value"
      color="error"
      :title="apiErrorMessage(detail.error.value) ?? t('error.generic')"
    />
    <UCard v-else-if="contact">
      <template #header>
        <div class="flex items-center gap-4">
          <UAvatar
            :src="contact.avatar?.url"
            :alt="name"
            size="xl"
          />
          <div class="flex-1">
            <h2 class="text-lg font-semibold">
              {{ name }}
            </h2>
            <UBadge
              :color="contact.isActive ? 'success' : 'neutral'"
              variant="subtle"
            >
              {{ t(contact.isActive ? 'contacts.status.active' : 'contacts.status.inactive') }}
            </UBadge>
          </div>
          <UButton
            v-if="canUpdate"
            icon="i-lucide-pencil"
            :label="t('contacts.actions.edit')"
            :disabled="!hydrated"
            @click="formOpen = true"
          />
          <UButton
            v-if="canDelete"
            icon="i-lucide-trash"
            color="error"
            variant="soft"
            :label="t('contacts.actions.delete')"
            :disabled="!hydrated"
            @click="deleteOpen = true"
          />
        </div>
      </template>
      <dl class="grid grid-cols-[12rem_1fr] gap-y-3 text-sm">
        <dt class="text-muted">
          {{ t('contacts.fields.email') }}
        </dt>
        <dd>{{ contact.email ?? '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.phone') }}
        </dt>
        <dd>{{ contact.phone ?? '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.address') }}
        </dt>
        <dd>{{ formatAddress(contact.address) || '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.discount') }}
        </dt>
        <dd>{{ contact.discount ? formatMoney(contact.discount, locale) : '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.balance') }}
        </dt>
        <dd>{{ contact.balance ? formatMoney(contact.balance, locale) : '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.birthDate') }}
        </dt>
        <dd>{{ contact.birthDate ? formatDate(contact.birthDate) : '—' }}</dd>
        <dt class="text-muted">
          {{ t('contacts.fields.file') }}
        </dt>
        <dd>
          <UButton
            v-if="contact.file"
            variant="link"
            icon="i-lucide-paperclip"
            :label="contact.file.name"
            :disabled="!hydrated"
            class="p-0"
            @click="downloadFile(contact.file.uuid)"
          />
          <span v-else>—</span>
        </dd>
      </dl>
    </UCard>
    <ContactFormModal
      v-model:open="formOpen"
      :contact-uuid="uuid"
    />
    <ContactDeleteModal
      v-model:open="deleteOpen"
      :contact="contact ? { uuid: contact.uuid, name } : null"
      @deleted="navigateTo('/contacts')"
    />
  </div>
</template>
