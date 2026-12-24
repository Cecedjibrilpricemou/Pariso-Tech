<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';

/**
 * Bascule entre mode clair et mode sombre.
 * « compact » : icône seule dans un cercle (en-tête du site) ;
 * sinon un interrupteur « Mode sombre » (menu du téléphone, bas du menu du back office).
 *
 * Le serveur ne connaît pas le mode choisi : icône, texte et position de
 * l'interrupteur suivent la classe « dark » en CSS (aucun clignotement) ;
 * l'état lu par les lecteurs d'écran est mis à jour au montage.
 */
/** label : texte de l'interrupteur (le back office passe le sien, dans sa langue). */
const props = withDefaults(defineProps<{ compact?: boolean; label?: string }>(), { compact: false, label: undefined });
const { t } = useI18n();
const { theme, toggle } = useTheme();
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const isDark = computed(() => mounted.value && theme.value === 'dark');
const label = computed(() => (isDark.value ? t('theme.toLight') : t('theme.toDark')));
</script>

<template>
  <button
    v-if="props.compact"
    type="button"
    :aria-label="label"
    :title="label"
    data-theme-toggle
    class="inline-flex size-10 items-center justify-center rounded-full border border-trait font-medium transition-colors hover:border-nuit hover:text-nuit"
    @click="toggle"
  >
    <Sun class="hidden size-[1.15em] shrink-0 dark:block" :stroke-width="1.75" aria-hidden="true" />
    <Moon class="size-[1.15em] shrink-0 dark:hidden" :stroke-width="1.75" aria-hidden="true" />
  </button>

  <button
    v-else
    type="button"
    role="switch"
    :aria-checked="isDark"
    :title="props.label ?? label"
    data-theme-toggle
    class="inline-flex items-center gap-3 font-medium transition-colors"
    @click="toggle"
  >
    <Moon class="size-[1.15em] shrink-0" :stroke-width="1.75" aria-hidden="true" />
    <span data-texte class="flex-1 text-left">{{ props.label ?? t('theme.dark') }}</span>
    <!-- Interrupteur : bouton à gauche en mode clair, à droite en mode sombre. -->
    <span
      class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-current/25 transition-colors dark:bg-action"
      aria-hidden="true"
    >
      <span
        class="absolute left-0.5 grid size-5 place-items-center rounded-full bg-white text-encre shadow-sm transition-transform duration-200 dark:translate-x-5"
      >
        <Sun class="size-3 dark:hidden" :stroke-width="2" />
        <Moon class="hidden size-3 dark:block" :stroke-width="2" />
      </span>
    </span>
  </button>
</template>
