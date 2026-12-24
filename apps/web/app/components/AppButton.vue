<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

/**
 * Bouton ou lien en forme de bouton.
 * - action : orange, pour l'action principale (texte bleu nuit pour le contraste) ;
 * - contour : secondaire, sur fond clair ;
 * - contour-clair : secondaire, sur fond sombre.
 */
const props = withDefaults(
  defineProps<{
    to?: RouteLocationRaw;
    href?: string;
    variant?: 'action' | 'contour' | 'contour-clair';
    size?: 'md' | 'lg';
    type?: 'button' | 'submit';
  }>(),
  { variant: 'action', size: 'md', type: 'button' },
);

const classes = computed(() => [
  'inline-flex items-center justify-center rounded-md font-semibold whitespace-nowrap',
  'transition-colors duration-150',
  props.size === 'lg' ? 'h-13 px-7 text-base' : 'h-11 px-5 text-[0.9375rem]',
  {
    action: 'bg-action text-encre hover:bg-action-vif',
    contour: 'border-2 border-nuit text-nuit hover:bg-brume',
    'contour-clair': 'border-2 border-white/60 text-white hover:border-white',
  }[props.variant],
]);
</script>

<template>
  <NuxtLink v-if="to || href" :to="to ?? href" :class="classes">
    <slot />
  </NuxtLink>
  <button v-else :type="type" :class="classes">
    <slot />
  </button>
</template>
