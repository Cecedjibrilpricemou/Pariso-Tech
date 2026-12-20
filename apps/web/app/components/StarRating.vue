<script setup lang="ts">
/** Note sur 5 en étoiles, avec un texte lisible par les lecteurs d'écran. */
const props = withDefaults(defineProps<{ value: number; size?: 'sm' | 'lg' }>(), {
  size: 'sm',
});
const { t, n } = useI18n();
const label = computed(() => t('reviews.ratingLabel', { rating: n(props.value) }));
</script>

<template>
  <span role="img" :aria-label="label" class="inline-flex gap-0.5 text-action">
    <svg
      v-for="i in 5"
      :key="i"
      viewBox="0 0 20 20"
      :class="size === 'lg' ? 'size-6' : 'size-4'"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`etoile-${i}-${Math.round(value * 10)}`">
          <stop :offset="`${Math.min(Math.max(value - i + 1, 0), 1) * 100}%`" stop-color="currentColor" />
          <stop offset="0" stop-color="#DDE2EA" />
        </linearGradient>
      </defs>
      <path
        :fill="`url(#etoile-${i}-${Math.round(value * 10)})`"
        d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z"
      />
    </svg>
  </span>
</template>
