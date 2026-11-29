<script setup lang="ts">
import ContactTable from '~/features/contacts/components/ContactTable.vue'

// Client-rendered (`/spa/**` route rule), bearer token from oidc-client-ts.
definePageMeta({ layout: 'dashboard', title: 'contacts.title', middleware: ['bearer-auth'] })
</script>

<template>
  <ContactTable :link-to-detail="false" />
</template>
