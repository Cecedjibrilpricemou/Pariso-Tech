<script setup lang="ts">
import type { Media } from '#shared/types/site';
import { Mail, MessageCircle } from '@lucide/vue';

const props = defineProps<{ headline: string; subheadline: string; image: Media | null }>();
const { t } = useI18n();
const localePath = useLocalePath();
const photo = computed(() => sitePhoto('hero', props.image, t('home.photos.hero')));
</script>

<template>
  <section class="mx-auto max-w-7xl px-5 pt-6 pb-12 sm:px-8 lg:pt-10 lg:pb-16">
    <div class="grid gap-4 lg:grid-cols-12 lg:gap-5">
      <div
        class="sur-fond-sombre flex flex-col justify-between gap-12 rounded-bloc bg-encre p-8 text-white sm:p-12 lg:col-span-7 lg:min-h-[36rem] lg:p-14"
      >
        <h1 class="max-w-[14ch] text-[2.5rem] sm:text-6xl lg:text-[3.6rem] xl:text-[4rem]">{{ headline }}</h1>
        <div>
          <p class="max-w-md text-lg text-white/80 sm:text-xl">{{ subheadline }}</p>
          <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-4">
            <AppButton :to="localePath('demande')" size="lg">
              {{ t('cta.request') }}
            </AppButton>
            <AppButton :to="{ path: localePath('/'), hash: '#plateformes' }" variant="contour-clair" size="lg">
              {{ t('home.discover') }}
            </AppButton>
          </div>
        </div>
      </div>

      <div class="relative aspect-[4/3] overflow-hidden rounded-bloc bg-brume lg:col-span-5 lg:aspect-auto">
        <AppImage
          :media="photo"
          eager
          sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw"
          class="absolute inset-0 size-full object-cover"
        />
        <div
          class="absolute right-4 bottom-4 left-4 hidden items-start gap-4 sm:flex rounded-2xl bg-surface p-4 shadow-[0_12px_32px_-12px_rgb(10_26_51/0.35)] sm:right-auto sm:max-w-sm sm:p-5"
        >
          <span class="flex shrink-0 -space-x-2" aria-hidden="true">
            <span class="grid size-10 place-items-center rounded-full bg-action text-encre ring-2 ring-white">
              <MessageCircle class="size-5" :stroke-width="1.75" />
            </span>
            <span class="grid size-10 place-items-center rounded-full bg-encre text-white ring-2 ring-white">
              <Mail class="size-5" :stroke-width="1.75" />
            </span>
          </span>
          <span>
            <span class="block font-semibold">{{ t('home.heroCard.title') }}</span>
            <span class="mt-0.5 block text-sm text-ardoise">{{ t('home.heroCard.text') }}</span>
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
