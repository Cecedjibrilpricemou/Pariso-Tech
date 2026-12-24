<script setup lang="ts">
import { Languages } from '@lucide/vue';

/**
 * Langue du back office : le bouton propose l'autre langue, écrite dans
 * cette langue (« English » ou « Français »). La page ouverte se recharge.
 */
const toEnglish = computed(() => boLang.value === 'fr');
</script>

<template>
  <button
    type="button"
    :lang="toEnglish ? 'en' : 'fr'"
    :title="toEnglish ? 'Switch the back office to English' : 'Passer le back office en français'"
    data-langue-bo
    class="inline-flex items-center gap-3 font-medium transition-colors"
    @click="setBoLang(toEnglish ? 'en' : 'fr')"
  >
    <Languages class="size-[1.15em] shrink-0" :stroke-width="1.75" aria-hidden="true" />
    <span data-texte class="flex-1 text-left">{{ toEnglish ? 'English' : 'Français' }}</span>
    <span
      class="rounded-md border border-current/30 px-1.5 text-xs font-semibold tracking-wide"
      aria-hidden="true"
    >{{ toEnglish ? 'EN' : 'FR' }}</span>
  </button>
</template>
