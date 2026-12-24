<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';

/**
 * Bascule entre mode clair et mode sombre.
 * « compact » : icône seule dans un cercle (en-tête du site) ;
 * sinon icône et texte (menu du téléphone, bas du menu du back office).
 *
 * Le serveur ne connaît pas le mode choisi : icône et texte suivent la classe
 * « dark » en CSS (aucun clignotement), l'étiquette lue est mise à jour au montage.
 */
const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
const { t } = useI18n();
const { theme, toggle } = useTheme();
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const isDark = computed(() => mounted.value && theme.value === 'dark');
const label = computed(() => (isDark.value ? t('theme.toLight') : t('theme.toDark')));
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="props.compact ? label : undefined"
    data-theme-toggle
    class="inline-flex items-center gap-2 font-medium transition-colors"
    :class="props.compact ? 'size-10 justify-center rounded-full border border-trait hover:border-nuit hover:text-nuit' : ''"
    @click="toggle"
  >
    <Sun class="hidden size-[1.15em] shrink-0 dark:block" :stroke-width="1.75" aria-hidden="true" />
    <Moon class="size-[1.15em] shrink-0 dark:hidden" :stroke-width="1.75" aria-hidden="true" />
    <template v-if="!props.compact">
      <span class="dark:hidden" aria-hidden="true">{{ t('theme.toDark') }}</span>
      <span class="hidden dark:inline" aria-hidden="true">{{ t('theme.toLight') }}</span>
    </template>
  </button>
</template>
