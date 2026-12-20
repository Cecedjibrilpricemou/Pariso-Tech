<script setup lang="ts">
import type { KeyFigure } from '#shared/types/site';

defineProps<{ items: KeyFigure[] }>();
</script>

<template>
  <dl class="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
    <div v-for="figure in items" :key="figure.id" class="flex flex-col-reverse border-l-2 border-action pl-5">
      <dt class="mt-2 text-ardoise">{{ figure.label }}</dt>
      <dd class="font-display text-4xl font-bold tracking-tight sm:text-5xl">{{ figure.value }}</dd>
    </div>
  </dl>
</template>
