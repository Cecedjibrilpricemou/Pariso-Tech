<script setup lang="ts">
import type { Partner } from '#shared/types/site';

defineProps<{ items: Partner[] }>();
</script>

<template>
  <ul class="flex flex-wrap items-center gap-x-14 gap-y-10">
    <li v-for="partner in items" :key="partner.id">
      <component
        :is="partner.websiteUrl ? 'a' : 'span'"
        :href="partner.websiteUrl ?? undefined"
        :target="partner.websiteUrl ? '_blank' : undefined"
        :rel="partner.websiteUrl ? 'noopener' : undefined"
        class="block"
      >
        <AppImage
          v-if="partner.logo"
          :media="{ ...partner.logo, alt: partner.logo.alt || partner.name }"
          sizes="160px"
          class="h-12 w-auto max-w-40 object-contain"
        />
        <span v-else class="font-display text-xl font-semibold text-ardoise">{{ partner.name }}</span>
      </component>
    </li>
  </ul>
</template>
