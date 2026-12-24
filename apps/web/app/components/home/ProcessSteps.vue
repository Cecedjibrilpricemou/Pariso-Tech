<script setup lang="ts">
import type { Media } from '#shared/types/site';

/** « Comment nous travaillons » : les quatre étapes d'un projet, dans l'ordre. */
const props = defineProps<{ image: Media | null }>();
const { t } = useI18n();
const photo = computed(() => sitePhoto('process', props.image, t('home.photos.process')));
const STEPS = ['listen', 'design', 'build', 'launch'] as const;
</script>

<template>
  <div class="grid gap-10 lg:grid-cols-12 lg:gap-14">
    <div class="relative hidden overflow-hidden rounded-bloc bg-brume md:block md:aspect-[16/9] lg:col-span-5 lg:aspect-[4/5]">
      <AppImage
        :media="photo"
        sizes="(min-width: 1024px) 480px, 100vw"
        class="absolute inset-0 size-full object-cover"
      />
    </div>

    <ol class="lg:col-span-7 lg:self-center">
      <li
        v-for="(step, i) in STEPS"
        :key="step"
        class="grid grid-cols-[auto_1fr] gap-x-5 border-t border-trait py-7 first:border-t-0 first:pt-0 last:pb-0 sm:gap-x-7"
      >
        <span
          class="grid size-12 place-items-center rounded-full bg-nuit font-display text-lg font-bold text-inverse"
          aria-hidden="true"
        >{{ i + 1 }}</span>
        <div>
          <h3 class="text-xl">{{ t(`home.process.${step}.title`) }}</h3>
          <p class="mt-2 max-w-xl text-ardoise">{{ t(`home.process.${step}.text`) }}</p>
        </div>
      </li>
    </ol>
  </div>
</template>
