<script setup lang="ts">
/** En-tête d'une page du back office : titre, phrase d'aide, actions à droite. */
defineProps<{ title: string; description?: string }>();
</script>

<template>
  <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div class="min-w-0">
      <slot name="before" />
      <h1 class="text-3xl">{{ title }}</h1>
      <p v-if="description" class="mt-2 max-w-2xl text-ardoise">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-3">
      <slot name="actions" />
    </div>
  </div>
</template>
