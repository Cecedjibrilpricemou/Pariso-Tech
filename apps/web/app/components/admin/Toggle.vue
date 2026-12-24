<script setup lang="ts">
/**
 * Interrupteur oui / non (rôle « switch ») : l'état est dit en toutes
 * lettres à côté, pas seulement par la couleur.
 */
const props = defineProps<{
  modelValue: boolean;
  /** Texte lu par les lecteurs d'écran : « Afficher Afrika School sur le site ». */
  label: string;
  on: string;
  off: string;
  disabled?: boolean;
  /** Masque le texte d'état (affiché ailleurs). */
  compact?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    class="group inline-flex min-h-10 items-center gap-2.5 rounded-md text-[0.9375rem] font-medium disabled:opacity-50"
    @click="emit('update:modelValue', !props.modelValue)"
  >
    <span
      class="relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150"
      :class="modelValue ? 'bg-nuit' : 'bg-trait'"
      aria-hidden="true"
    >
      <span
        class="absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform duration-150 motion-reduce:transition-none"
        :class="modelValue ? 'translate-x-5' : ''"
      />
    </span>
    <span v-if="!compact" :class="modelValue ? 'text-nuit' : 'text-ardoise'">{{ modelValue ? on : off }}</span>
  </button>
</template>
