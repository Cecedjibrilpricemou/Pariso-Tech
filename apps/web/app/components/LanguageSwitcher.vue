<script setup lang="ts">
/** Lien vers la même page dans l'autre langue (le site en a deux). */
const { locale, locales } = useI18n();
const switchLocalePath = useSwitchLocalePath();

const other = computed(() => locales.value.find((l) => l.code !== locale.value));
</script>

<template>
  <NuxtLink
    v-if="other"
    :to="switchLocalePath(other.code)"
    :lang="other.language"
    :hreflang="other.language"
    class="font-medium underline-offset-4 hover:underline"
  >
    {{ other.name }}
  </NuxtLink>
</template>
