<script setup lang="ts">
import { Languages, Moon, Sun } from '@lucide/vue';

/**
 * Mode sombre et langue du back office, en haut à droite.
 * « dark » : sur la barre bleue du téléphone.
 */
const props = withDefaults(defineProps<{ dark?: boolean }>(), { dark: false });
const { theme, toggle } = useTheme();
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const isDark = computed(() => mounted.value && theme.value === 'dark');
const toEnglish = computed(() => boLang.value === 'fr');

const button = computed(() =>
  props.dark
    ? 'border-white/25 text-white hover:border-white/60'
    : 'border-trait bg-surface text-nuit hover:border-nuit',
);
</script>

<template>
  <div class="flex items-center gap-2">
    <button
      type="button"
      role="switch"
      :aria-checked="isDark"
      :aria-label="tr('Mode sombre')"
      :title="tr('Mode sombre')"
      data-theme-toggle
      class="grid size-10 place-items-center rounded-full border transition-colors"
      :class="button"
      @click="toggle"
    >
      <Sun class="hidden size-5 dark:block" :stroke-width="1.75" aria-hidden="true" />
      <Moon class="size-5 dark:hidden" :stroke-width="1.75" aria-hidden="true" />
    </button>
    <button
      type="button"
      :lang="toEnglish ? 'en' : 'fr'"
      :aria-label="toEnglish ? 'English' : 'Français'"
      :title="toEnglish ? 'Switch the back office to English' : 'Passer le back office en français'"
      data-langue-bo
      class="inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors"
      :class="button"
      @click="setBoLang(toEnglish ? 'en' : 'fr')"
    >
      <Languages class="size-4.5" :stroke-width="1.75" aria-hidden="true" />
      {{ toEnglish ? 'EN' : 'FR' }}
    </button>
  </div>
</template>
