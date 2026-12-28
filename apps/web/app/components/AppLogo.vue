<script setup lang="ts">
/**
 * Logo du site choisi dans Paramètres, sinon le monogramme P sur carré
 * bleu nuit ; avec ou sans le nom.
 */
const props = withDefaults(
  defineProps<{
    withName?: boolean;
    /** Couleur du nom : sombre sur fond clair, clair sur fond sombre. */
    tone?: 'dark' | 'light';
    /** Aperçu dans Paramètres : image à montrer (null : le P). Absent : le logo du site. */
    preview?: string | null;
  }>(),
  { withName: true, tone: 'dark', preview: undefined },
);
const site = useSiteStore();
/** Icône PNG carrée sur fond blanc : lisible sur fond clair comme sombre. */
const icon = computed(() => (props.preview !== undefined ? props.preview : (site.settings?.logo?.icon ?? null)));
</script>

<template>
  <span class="inline-flex items-center gap-2.5">
    <img
      v-if="icon"
      :src="icon"
      alt=""
      width="36"
      height="36"
      class="size-9 shrink-0 rounded-[0.55rem] bg-white object-contain"
      :class="tone === 'dark' ? 'ring-1 ring-trait' : ''"
      data-logo-site
    />
    <svg
      v-else
      class="size-9 shrink-0"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        width="64"
        height="64"
        rx="14"
        :fill="tone === 'light' ? '#ffffff' : 'var(--color-nuit)'"
      />
      <path
        d="M23 50V17.5h10.5a9.5 9.5 0 0 1 0 19H23"
        fill="none"
        :stroke="tone === 'light' ? '#0A1A33' : 'var(--color-inverse)'"
        stroke-width="7"
        stroke-linejoin="round"
      />
    </svg>
    <span
      v-if="withName"
      class="font-display text-lg font-bold tracking-tight whitespace-nowrap"
      :class="tone === 'light' ? 'text-white' : 'text-nuit'"
    >
      Pariso Tech
    </span>
  </span>
</template>
