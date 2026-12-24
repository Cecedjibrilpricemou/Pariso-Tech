<script setup lang="ts">
import type { Service } from '#shared/types/site';

defineProps<{ items: Service[] }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <ul class="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
    <li v-for="service in items" :key="service.slug">
      <span
        v-if="iconFor(service.icon)"
        class="mb-5 flex size-12 items-center justify-center rounded-xl bg-surface text-nuit"
      >
        <AppIcon :name="service.icon" class="size-6" />
      </span>
      <h3 class="text-xl">{{ service.title }}</h3>
      <p v-if="service.description" class="mt-3 text-ardoise">{{ service.description }}</p>
      <NuxtLink
        :to="localePath({ name: 'demande', query: { type: 'devis', service: service.slug } })"
        class="mt-4 inline-block font-medium underline underline-offset-4 hover:text-ardoise"
      >
        {{ t('request.quoteService') }}<span class="sr-only"> : {{ service.title }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>
