<script setup lang="ts">
import type { Component } from 'vue';

/**
 * Page ou liste vide du back office : icône de la rubrique, phrase qui dit
 * ce qui se passe, et l'action pour la remplir (emplacement par défaut).
 */
defineProps<{ icon: Component; title: string; text?: string }>();
</script>

<template>
  <div class="flex flex-col items-center px-5 py-12 text-center">
    <span class="grid size-12 place-items-center rounded-2xl bg-brume text-nuit" aria-hidden="true">
      <component :is="icon" class="size-6" :stroke-width="1.75" />
    </span>
    <p class="mt-4 text-lg font-semibold">{{ title }}</p>
    <p v-if="text" class="mt-1 max-w-md text-ardoise">{{ text }}</p>
    <div v-if="$slots.default" class="mt-6">
      <slot />
    </div>
  </div>
</template>
