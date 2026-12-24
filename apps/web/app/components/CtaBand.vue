<script setup lang="ts">
/** Dernier appel à l'action, en bas de l'accueil et des fiches. */
const props = defineProps<{ title?: string; text?: string; to?: string }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <section class="mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:pb-28">
    <div
      class="sur-fond-sombre flex flex-col gap-8 rounded-bloc bg-encre p-8 text-white sm:p-12 lg:flex-row lg:items-end lg:justify-between lg:p-14"
    >
      <div class="max-w-2xl">
        <h2 class="text-3xl sm:text-4xl">{{ props.title ?? t('cta.title') }}</h2>
        <p class="mt-4 text-lg text-ardoise-clair">{{ props.text ?? t('cta.text') }}</p>
      </div>
      <AppButton :to="props.to ?? localePath('demande')" size="lg" class="self-start lg:self-auto">
        {{ t('cta.request') }}
      </AppButton>
    </div>
  </section>
</template>
