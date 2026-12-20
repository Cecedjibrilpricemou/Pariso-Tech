<script setup lang="ts">
import type { Faq } from '#shared/types/site';

defineProps<{ items: Faq[] }>();
</script>

<template>
  <div class="max-w-3xl border-t border-trait">
    <details v-for="faq in items" :key="faq.id" class="group border-b border-trait">
      <summary
        class="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium [&::-webkit-details-marker]:hidden"
      >
        {{ faq.question }}
        <svg viewBox="0 0 20 20" class="size-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true">
          <path d="M10 3v14M3 10h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </summary>
      <div class="pb-6 text-ardoise">
        <p v-for="(p, i) in paragraphs(faq.answer)" :key="i" class="mt-3 whitespace-pre-line first:mt-0">{{ p }}</p>
      </div>
    </details>
  </div>
</template>
