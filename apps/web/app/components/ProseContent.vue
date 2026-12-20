<script setup lang="ts">
/**
 * Texte long : Markdown (articles) ou texte simple coupé en paragraphes
 * (fiches applications, réalisations, offres).
 */
const props = withDefaults(
  defineProps<{ source: string | null | undefined; markdown?: boolean }>(),
  { markdown: false },
);
const html = computed(() => (props.markdown ? renderMarkdown(props.source) : ''));
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html : HTML produit par markdown-it, HTML brut désactivé -->
  <div v-if="markdown" class="prose" v-html="html" />
  <div v-else class="prose">
    <p v-for="(p, i) in paragraphs(source)" :key="i" class="whitespace-pre-line">{{ p }}</p>
  </div>
</template>
