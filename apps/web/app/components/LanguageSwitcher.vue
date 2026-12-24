<script setup lang="ts">
import { Globe } from '@lucide/vue';

/**
 * Lien vers la même page dans l'autre langue (le site en a deux).
 * « compact » : un globe et le code de la langue (FR, EN), pour l'en-tête.
 */
const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
const { locale, locales } = useI18n();
const switchLocalePath = useSwitchLocalePath();

const other = computed(() => locales.value.find((l) => l.code !== locale.value));
</script>

<template>
  <NuxtLink
    v-if="other"
    :to="switchLocalePath(other.code)"
    :lang="other.language"
    :hreflang="other.language"
    :aria-label="props.compact ? other.name : undefined"
    :title="props.compact ? other.name : undefined"
    class="inline-flex items-center gap-1.5 font-medium underline-offset-4"
    :class="props.compact ? 'h-10 rounded-full border border-trait px-3 hover:border-nuit hover:text-nuit' : 'hover:underline'"
  >
    <Globe class="size-[1.1em] shrink-0" :stroke-width="1.75" aria-hidden="true" />
    <span v-if="props.compact" class="text-sm tracking-wide">{{ other.code.toUpperCase() }}</span>
    <span v-else>{{ other.name }}</span>
  </NuxtLink>
</template>
