<script setup lang="ts">
// Page provisoire : la liste des offres arrive avec le lot 8.
const { t } = useI18n();

useSeoMeta({
  title: () => t('careers.title'),
  robots: 'noindex',
});
</script>

<template>
  <section class="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
    <h1 class="max-w-2xl text-4xl sm:text-5xl">{{ t('careers.title') }}</h1>
    <p class="mt-6 max-w-xl text-xl text-ardoise">{{ t('careers.soon') }}</p>
  </section>
</template>
