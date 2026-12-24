<script setup lang="ts">
/** Photo de profil, ou initiales sur fond bleu nuit quand il n'y en a pas. */
const props = withDefaults(defineProps<{ name?: string | null; email?: string; src?: string | null; size?: number }>(), {
  name: null,
  email: '',
  src: null,
  size: 40,
});

const initials = computed(() => {
  const source = props.name?.trim() || props.email.split('@')[0] || '?';
  const words = source.split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
});
</script>

<template>
  <img
    v-if="props.src"
    :src="props.src"
    alt=""
    :width="props.size"
    :height="props.size"
    class="shrink-0 rounded-full object-cover"
    :style="{ width: `${props.size}px`, height: `${props.size}px` }"
  />
  <span
    v-else
    class="grid shrink-0 place-items-center rounded-full bg-nuit font-display font-semibold text-inverse"
    :style="{ width: `${props.size}px`, height: `${props.size}px`, fontSize: `${Math.round(props.size * 0.38)}px` }"
    aria-hidden="true"
  >
    {{ initials }}
  </span>
</template>
