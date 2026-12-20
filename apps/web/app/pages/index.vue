<script setup lang="ts">
import type { HomeResponse } from '~/types/site';

const { t, locale } = useI18n();
const localePath = useLocalePath();

// Textes modifiables dans le back office ; repli sur les traductions du site.
const { data } = await useApi<HomeResponse>('/public/home', {
  query: { locale },
});

const headline = computed(
  () => data.value?.settings.hero.headline || t('home.heroHeadline'),
);
const subheadline = computed(
  () => data.value?.settings.hero.subheadline || t('home.heroSubheadline'),
);

useSeoMeta({
  title: () => t('home.title'),
  description: () => subheadline.value,
});
</script>

<template>
  <section class="mx-auto max-w-7xl px-5 pt-6 pb-20 sm:px-8 lg:pt-10 lg:pb-28">
    <div class="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-14">
      <div
        class="sur-fond-sombre flex min-h-[24rem] flex-col justify-end rounded-bloc bg-nuit p-8 text-white sm:min-h-[28rem] sm:p-12 lg:col-span-6 lg:aspect-square lg:max-h-[calc(100dvh-8rem)] lg:min-h-[32rem] lg:p-14"
      >
        <h1 class="text-[2.5rem] sm:text-6xl lg:text-[3.5rem] xl:text-[4rem]">{{ headline }}</h1>
      </div>

      <div class="lg:col-span-5 lg:col-start-8 lg:pb-3">
        <p class="max-w-md text-xl text-ardoise">{{ subheadline }}</p>
        <div class="mt-9 flex flex-wrap gap-4">
          <AppButton :to="localePath('demande')" size="lg">
            {{ t('cta.request') }}
          </AppButton>
          <AppButton
            :to="{ path: localePath('/'), hash: '#plateformes' }"
            variant="contour"
            size="lg"
          >
            {{ t('home.discover') }}
          </AppButton>
        </div>
      </div>
    </div>
  </section>
</template>
