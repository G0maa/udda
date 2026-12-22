<script setup lang="ts">
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import type { ContactIndexItemDto } from '#shared/app.contract'
import { PERMISSIONS } from '#shared/app.permissions'
import { CONTACTS_PER_PAGE, useContactList } from '../contact.queries'
import { useContactListRoute } from '../useContactListRoute'

const props = defineProps<{ linkToDetail: boolean }>()
const emit = defineEmits<{ edit: [uuid: string], delete: [contact: ContactIndexItemDto] }>()

const { t } = useI18n()
const hydrated = useHydrated()
const canUpdate = useCan(PERMISSIONS.CONTACT_UPDATE)
const canDelete = useCan(PERMISSIONS.CONTACT_DELETE)
const { params, update } = useContactListRoute()
const list = useContactList(params)

const UBadge = resolveComponent('UBadge')
const UButton = resolveComponent('UButton')
const UDropdownMenu = resolveComponent('UDropdownMenu')
const NuxtLink = resolveComponent('NuxtLink')

// Search: debounced 300 ms into the URL.
const search = ref(params.value.search ?? '')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => update({ search: value.trim() || undefined }), 300)
})

const filterItems = computed(() => [
  { label: t('contacts.filter.all'), value: 'all' },
  { label: t('contacts.filter.active'), value: 'true' },
  { label: t('contacts.filter.inactive'), value: 'false' },
])
const activeFilter = computed({
  get: () => params.value.isActive ?? 'all',
  set: (value: string) => update({ isActive: value === 'true' || value === 'false' ? value : undefined }),
})
const page = computed({
  get: () => params.value.page,
  set: (value: number) => update({ page: value }),
})

function toggleSort(): void {
  update({ sort: params.value.sort === 'asc' ? 'desc' : params.value.sort === 'desc' ? undefined : 'asc' })
}

function rowActions(contact: ContactIndexItemDto): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = []
  if (canUpdate.value) {
    items.push({ label: t('contacts.actions.edit'), icon: 'i-lucide-pencil', onSelect: () => emit('edit', contact.uuid) })
  }
  if (canDelete.value) {
    items.push({ label: t('contacts.actions.delete'), icon: 'i-lucide-trash', color: 'error', onSelect: () => emit('delete', contact) })
  }
  return items
}

const columns = computed<TableColumn<ContactIndexItemDto>[]>(() => [
  {
    accessorKey: 'name',
    header: () => h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      label: t('contacts.fields.name'),
      trailingIcon: params.value.sort === 'asc' ? 'i-lucide-arrow-up' : params.value.sort === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up-down',
      class: '-mx-2.5',
      disabled: !hydrated.value,
      onClick: toggleSort,
    }),
    cell: ({ row }) => props.linkToDetail
      ? h(NuxtLink, { to: `/contacts/${row.original.uuid}`, class: 'font-medium text-highlighted hover:underline' }, () => row.original.name)
      : h('span', { class: 'font-medium text-highlighted' }, row.original.name),
  },
  { accessorKey: 'email', header: t('contacts.fields.email'), cell: ({ row }) => row.original.email ?? '' },
  { accessorKey: 'phone', header: t('contacts.fields.phone'), cell: ({ row }) => row.original.phone ?? '' },
  {
    accessorKey: 'isActive',
    header: t('contacts.fields.status'),
    cell: ({ row }) => h(UBadge, { color: row.original.isActive ? 'success' : 'neutral', variant: 'subtle' }, () => t(row.original.isActive ? 'contacts.status.active' : 'contacts.status.inactive')),
  },
  {
    id: 'actions',
    cell: ({ row }) => {
      const items = rowActions(row.original)
      return items.length === 0
        ? null
        : h('div', { class: 'text-right' }, h(UDropdownMenu, { items, content: { align: 'end' } }, () => h(UButton, {
            'icon': 'i-lucide-ellipsis-vertical',
            'color': 'neutral',
            'variant': 'ghost',
            'disabled': !hydrated.value,
            'aria-label': t('contacts.actions.open', { name: row.original.name }),
          })))
    },
  },
])
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        :placeholder="t('contacts.search')"
        :aria-label="t('contacts.search')"
        class="w-72"
      />
      <USelect
        v-model="activeFilter"
        :items="filterItems"
        :aria-label="t('contacts.filter.label')"
        class="w-40"
      />
    </div>
    <UTable
      :data="list.data.value?.items ?? []"
      :columns="columns"
      :loading="list.isLoading.value"
      :empty="t('contacts.empty')"
    />
    <div
      v-if="(list.data.value?.meta.total ?? 0) > CONTACTS_PER_PAGE"
      class="flex justify-end"
    >
      <UPagination
        v-model:page="page"
        :total="list.data.value?.meta.total ?? 0"
        :items-per-page="CONTACTS_PER_PAGE"
        :disabled="!hydrated"
      />
    </div>
  </div>
</template>
