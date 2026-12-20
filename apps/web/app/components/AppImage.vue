<script setup lang="ts">
import type { Media } from '#shared/types/site';

/** Image de la médiathèque : le navigateur choisit la bonne largeur (srcset). */
withDefaults(
  defineProps<{
    media: Media;
    /** Largeur affichée, pour le choix de la variante. */
    sizes?: string;
    /** Image visible dès l'ouverture de la page : chargée en priorité. */
    eager?: boolean;
  }>(),
  { sizes: '100vw', eager: false },
);
</script>

<template>
  <img
    :src="media.src"
    :srcset="media.srcset"
    :sizes="sizes"
    :width="media.width ?? undefined"
    :height="media.height ?? undefined"
    :alt="media.alt"
    :loading="eager ? 'eager' : 'lazy'"
    :fetchpriority="eager ? 'high' : undefined"
    decoding="async"
  />
</template>
