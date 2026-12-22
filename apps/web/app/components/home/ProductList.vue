<script setup lang="ts">
import type { ProductSummary } from '#shared/types/site';

defineProps<{ items: ProductSummary[] }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <ul class="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
    <li v-for="product in items" :key="product.slug">
      <NuxtLink
        :to="localePath({ name: 'plateformes-slug', params: { slug: product.slug } })"
        class="group block"
      >
        <!-- Aperçu : première capture, sinon le logo sur fond bleu nuit. -->
        <div class="relative aspect-[16/10] overflow-hidden rounded-2xl bg-nuit">
          <AppImage
            v-if="product.preview"
            :media="product.preview"
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            class="absolute inset-0 size-full object-cover object-top"
          />
          <div v-else class="absolute inset-0 grid place-items-center" aria-hidden="true">
            <span class="block size-20 overflow-hidden rounded-2xl">
              <AppImage v-if="product.logo" :media="product.logo" sizes="80px" class="size-full object-cover" />
              <span v-else class="flex size-full items-center justify-center bg-white/10 font-display text-4xl font-bold text-white">
                {{ product.name.charAt(0) }}
              </span>
            </span>
          </div>
        </div>

        <div class="mt-5 flex gap-4">
          <span v-if="product.preview" class="block size-12 shrink-0 overflow-hidden rounded-xl bg-nuit" aria-hidden="true">
            <AppImage v-if="product.logo" :media="product.logo" sizes="48px" class="size-full object-cover" />
            <span v-else class="flex size-full items-center justify-center font-display text-lg font-bold text-white">
              {{ product.name.charAt(0) }}
            </span>
          </span>
          <div class="min-w-0">
            <p class="text-sm text-ardoise">{{ t(`products.kind.${product.kind}`) }}</p>
            <h3 class="mt-0.5 text-xl underline-offset-4 group-hover:underline">{{ product.name }}</h3>
            <p v-if="product.tagline" class="mt-2 text-ardoise">{{ product.tagline }}</p>
          </div>
        </div>
      </NuxtLink>
    </li>
  </ul>
</template>
