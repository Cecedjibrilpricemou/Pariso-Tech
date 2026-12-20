<script setup lang="ts">
import type { CompanyValue } from '#shared/types/site';

defineProps<{ items: CompanyValue[] }>();
</script>

<template>
  <ul class="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
    <li v-for="value in items" :key="value.id" class="border-t-2 border-nuit pt-6">
      <AppIcon :name="value.icon" class="mb-4 size-7 text-nuit" />
      <h3 class="text-xl">{{ value.title }}</h3>
      <p v-if="value.description" class="mt-3 text-ardoise">{{ value.description }}</p>
    </li>
  </ul>
</template>
