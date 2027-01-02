<script setup lang="ts">
import type { Media } from '#shared/types/site';
import type { RouteLocationRaw } from 'vue-router';

/**
 * En-tête des pages intérieures : fil d'Ariane, titre, chapeau, photo
 * facultative, ou tout autre visuel passé dans l'emplacement « aside ».
 */
const props = defineProps<{
  title: string;
  lead?: string | null;
  trail?: { label: string; to: RouteLocationRaw }[];
  /** Photo à droite du titre (en dessous sur téléphone). */
  image?: Media | null;
}>();
const { t } = useI18n();
const localePath = useLocalePath();
const slots = useSlots();
const split = computed(() => !!props.image || !!slots.aside);
</script>

<template>
  <div class="mx-auto max-w-7xl px-5 pt-10 sm:px-8 lg:pt-14">
    <div :class="split ? ['grid gap-10 lg:grid-cols-12 lg:gap-14', slots.aside ? 'lg:items-center' : 'lg:items-end'] : ''">
      <div :class="split ? (slots.aside ? 'lg:col-span-6' : 'lg:col-span-7') : ''">
        <nav :aria-label="t('breadcrumb.label')">
          <ol class="flex flex-wrap gap-x-2 text-sm text-ardoise">
            <li>
              <NuxtLink :to="localePath('/')" class="hover:text-nuit hover:underline">{{ t('breadcrumb.home') }}</NuxtLink>
            </li>
            <li v-for="step in trail" :key="step.label" class="before:mr-2 before:content-['/']">
              <NuxtLink :to="step.to" class="hover:text-nuit hover:underline">{{ step.label }}</NuxtLink>
            </li>
          </ol>
        </nav>
        <slot name="before-title" />
        <h1 class="mt-6 max-w-4xl text-4xl sm:text-5xl lg:text-6xl">{{ title }}</h1>
        <p v-if="lead" class="mt-6 max-w-2xl text-xl text-ardoise">{{ lead }}</p>
        <slot />
      </div>

      <div v-if="slots.aside" class="lg:col-span-6">
        <slot name="aside" />
      </div>
      <div v-else-if="image" class="relative aspect-[3/2] overflow-hidden rounded-bloc bg-brume lg:col-span-5">
        <AppImage
          :media="image"
          eager
          sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw"
          class="absolute inset-0 size-full object-cover"
        />
      </div>
    </div>
  </div>
</template>
