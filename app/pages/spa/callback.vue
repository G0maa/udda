<script setup lang="ts">
const { t } = useI18n()

onMounted(async () => {
  const oidc = await useOidc()
  const user = await oidc.signinRedirectCallback()

  await navigateTo(spaReturnPath(user.state), { replace: true })
})
</script>

<template>
  <p class="p-6">
    {{ t('auth.signingIn') }}
  </p>
</template>
