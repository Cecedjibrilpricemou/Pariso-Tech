<script setup lang="ts">
/** Icône choisie dans le back office (voir utils/icons.ts). Décorative. */
const props = defineProps<{ name: string | null | undefined }>();
const icon = computed(() => iconFor(props.name));
</script>

<template>
  <component :is="icon" v-if="icon" aria-hidden="true" :stroke-width="1.75" />
</template>
