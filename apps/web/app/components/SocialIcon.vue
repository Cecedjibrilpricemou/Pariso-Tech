<script setup lang="ts">
import type { SocialNetwork } from '#shared/types/site';

/** Logo simplifié d'un réseau social, dessiné ici (aucune dépendance). Décoratif. */
defineProps<{ network: SocialNetwork }>();

/** Tracés pleins, sur une grille de 24. */
const FILLED: Partial<Record<SocialNetwork, string>> = {
  facebook:
    'M13.6 21v-7.6h2.6l.4-3.1h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.1c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.3H7.9v3.1h2.6V21z',
  linkedin:
    'M4.6 9.2h3.1V20H4.6zM6.2 3.9a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6ZM9.7 9.2h3v1.5c.4-.8 1.5-1.8 3.2-1.8 3.3 0 3.9 2.2 3.9 5V20h-3.1v-5.3c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V20H9.7z',
  youtube:
    'M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3z',
  tiktok:
    'M16.6 3c.3 2.3 1.6 3.7 3.9 3.9v3.2a7 7 0 0 1-3.9-1.2v6.2a5.8 5.8 0 1 1-5.8-5.8h.5v3.3a2.6 2.6 0 1 0 2.1 2.5V3z',
  x: 'M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z',
};
</script>

<template>
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g v-if="network === 'instagram'" fill="none" stroke="currentColor" stroke-width="1.9">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
    </g>
    <path v-else :d="FILLED[network]" fill="currentColor" fill-rule="evenodd" />
  </svg>
</template>
