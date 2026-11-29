<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { useFileUpload } from '../../files/useFileUpload'
import FileSlotField from './FileSlotField.vue'
import { useCreateContact, useUpdateContact } from '../contact.mutations'
import { useContactDetail } from '../contact.queries'
import { contactFormSchema, emptyContactForm, type ContactFormValues, type FileSlot, fileSlotUuid, toContactCreateInput, toContactForm, toContactUpdateInput } from '../contactForm'

/** Create (`contactUuid` null) or update a contact; the update form has a file field and an avatar. */
const props = defineProps<{ contactUuid: string | null }>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const toast = useToast()
const showError = useApiErrorToast()
const upload = useFileUpload()
const create = useCreateContact()
const update = useUpdateContact()
const detail = useContactDetail(computed(() => (open.value ? props.contactUuid : null)))

const state = reactive(emptyContactForm())
const file = ref<FileSlot>(null)
const avatar = ref<FileSlot>(null)
const saving = ref(false)

// (Re)fill the form whenever the modal opens or the detail arrives.
watch([open, () => detail.data.value], ([isOpen, loaded]) => {
  if (!isOpen) {
    return
  }
  Object.assign(state, props.contactUuid !== null && loaded ? toContactForm(loaded) : emptyContactForm())
  file.value = loaded?.file ? { uuid: loaded.file.uuid, name: loaded.file.name } : null
  avatar.value = loaded?.avatar ? { uuid: loaded.avatar.uuid, name: loaded.avatar.name, url: loaded.avatar.url } : null
}, { immediate: true })

async function uuidOf(slot: FileSlot): Promise<string | null> {
  return slot instanceof File ? upload.mutateAsync(slot) : fileSlotUuid(slot)
}

async function onSubmit(event: FormSubmitEvent<ContactFormValues>): Promise<void> {
  saving.value = true
  try {
    if (props.contactUuid === null) {
      await create.mutateAsync(toContactCreateInput(event.data, { fileUuid: null, avatarUuid: null }))
      toast.add({ title: t('contacts.toast.created', { name: `${event.data.firstName} ${event.data.lastName}` }), color: 'success' })
    }
    else {
      const files = { fileUuid: await uuidOf(file.value), avatarUuid: await uuidOf(avatar.value) }
      await update.mutateAsync(toContactUpdateInput(props.contactUuid, event.data, files, detail.data.value!))
      toast.add({ title: t('contacts.toast.updated', { name: `${event.data.firstName} ${event.data.lastName}` }), color: 'success' })
    }
    open.value = false
  }
  catch (error) {
    showError(error)
  }
  finally {
    saving.value = false
  }
}

const isEdit = computed(() => props.contactUuid !== null)
const loading = computed(() => isEdit.value && detail.data.value === undefined)
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t(isEdit ? 'contacts.form.updateTitle' : 'contacts.form.createTitle')"
  >
    <template #body>
      <UForm
        id="contact-form"
        :schema="contactFormSchema"
        :state="state"
        class="flex flex-col gap-4"
        :class="{ invisible: loading }"
        @submit="onSubmit"
      >
        <UFormField
          :label="t('contacts.fields.firstName')"
          name="firstName"
          required
        >
          <UInput
            v-model="state.firstName"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('contacts.fields.lastName')"
          name="lastName"
          required
        >
          <UInput
            v-model="state.lastName"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('contacts.fields.email')"
          name="email"
        >
          <UInput
            v-model="state.email"
            type="email"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('contacts.fields.phone')"
          name="phone"
          :hint="t('contacts.form.phoneHint')"
        >
          <UInput
            v-model="state.phone"
            type="tel"
            class="w-full"
          />
        </UFormField>
        <template v-if="isEdit">
          <UFormField
            :label="t('contacts.fields.active')"
            name="isActive"
          >
            <USwitch v-model="state.isActive" />
          </UFormField>
          <FileSlotField
            v-model="file"
            :label="t('contacts.fields.file')"
            name="file"
          />
          <FileSlotField
            v-model="avatar"
            :label="t('contacts.fields.avatar')"
            name="avatar"
            accept="image/*"
            image
          />
        </template>
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :label="t('common.cancel')"
          @click="open = false"
        />
        <UButton
          type="submit"
          form="contact-form"
          :label="t('common.save')"
          :loading="saving"
          :disabled="loading"
        />
      </div>
    </template>
  </UModal>
</template>
