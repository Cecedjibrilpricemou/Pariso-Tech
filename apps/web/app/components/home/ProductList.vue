<script setup lang="ts">
import type { ProductSummary } from '#shared/types/site';

defineProps<{ items: ProductSummary[] }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <ul class="grid gap-x-12 md:grid-cols-2">
    <li v-for="product in items" :key="product.slug" class="border-t border-trait">
      <NuxtLink
        :to="localePath({ name: 'plateformes-slug', params: { slug: product.slug } })"
        class="group flex gap-5 py-7"
      >
        <span class="block size-16 shrink-0 overflow-hidden rounded-2xl bg-nuit">
          <AppImage v-if="product.logo" :media="product.logo" sizes="64px" class="size-full object-cover" />
          <span v-else class="flex size-full items-center justify-center font-display text-2xl font-bold text-white" aria-hidden="true">
            {{ product.name.charAt(0) }}
          </span>
        </span>
        <div class="min-w-0">
          <p class="text-sm text-ardoise">{{ t(`products.kind.${product.kind}`) }}</p>
          <h3 class="mt-0.5 text-xl underline-offset-4 group-hover:underline">{{ product.name }}</h3>
          <p v-if="product.tagline" class="mt-2 text-ardoise">{{ product.tagline }}</p>
        </div>
      </NuxtLink>
    </li>
  </ul>
</template>
