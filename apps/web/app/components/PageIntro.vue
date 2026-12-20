<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

/** En-tête des pages intérieures : fil d'Ariane, titre, chapeau. */
defineProps<{
  title: string;
  lead?: string | null;
  trail?: { label: string; to: RouteLocationRaw }[];
}>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <div class="mx-auto max-w-7xl px-5 pt-10 sm:px-8 lg:pt-14">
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
</template>
