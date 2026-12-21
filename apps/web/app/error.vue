<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
const { t } = useI18n();
const localePath = useLocalePath();

const notFound = computed(() => props.error.statusCode === 404);
const title = computed(() =>
  notFound.value ? t('error.notFoundTitle') : t('error.genericTitle'),
);

// Toujours la mise en page du site (voir le modèle) : une adresse inconnue
// ne doit rien révéler du back office, même quand elle ressemble à la sienne.
useHead({ title, meta: [{ name: 'robots', content: 'noindex' }] });

const home = () => clearError({ redirect: localePath('/') });
</script>

<template>
  <NuxtLayout name="default">
    <section class="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
      <p class="font-display text-7xl font-bold tracking-tight text-trait sm:text-8xl">
        {{ error.statusCode }}
      </p>
      <h1 class="mt-6 max-w-xl text-4xl sm:text-5xl">{{ title }}</h1>
      <p class="mt-5 max-w-lg text-ardoise">
        {{ notFound ? t('error.notFoundText') : t('error.genericText') }}
      </p>
      <AppButton class="mt-10" size="lg" @click="home">{{ t('error.back') }}</AppButton>
    </section>
  </NuxtLayout>
</template>
