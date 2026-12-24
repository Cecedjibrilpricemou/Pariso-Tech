<script setup lang="ts">
import type { ProductSummary } from '#shared/types/site';

/**
 * Plateformes et applications de l'accueil.
 * Une seule : grande carte, aperçu à gauche et texte à droite.
 * Plusieurs : grille de cartes. L'aperçu est présenté dans une fenêtre de
 * navigateur ; sans capture, la fenêtre montre le logo et le nom.
 */
const props = defineProps<{ items: ProductSummary[] }>();
const { t } = useI18n();
const localePath = useLocalePath();

const featured = computed(() => props.items.length === 1);
const pagePath = (product: ProductSummary) => localePath({ name: 'plateformes-slug', params: { slug: product.slug } });

/** Adresse affichée dans la barre du navigateur : le domaine seul. */
function domain(product: ProductSummary) {
  if (product.websiteUrl) {
    try {
      return new URL(product.websiteUrl).host.replace(/^www\./, '');
    } catch {
      // Adresse mal formée : on retombe sur la page de la plateforme.
    }
  }
  return `pariso.tech/plateformes/${product.slug}`;
}
</script>

<template>
  <ul class="grid gap-x-8 gap-y-14" :class="featured ? '' : 'sm:grid-cols-2 lg:grid-cols-3'">
    <li
      v-for="product in items"
      :key="product.slug"
      class="group"
      :class="featured ? 'grid items-center gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-14' : 'flex flex-col'"
    >
      <!-- Aperçu dans une fenêtre de navigateur -->
      <NuxtLink :to="pagePath(product)" class="block rounded-2xl" tabindex="-1" aria-hidden="true">
        <div
          class="overflow-hidden rounded-2xl bg-encre shadow-[0_30px_60px_-30px_rgb(10_26_51/0.55)] ring-1 ring-nuit/10 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
        >
          <div class="flex h-9 items-center gap-3 border-b border-white/10 bg-encre-profond px-4">
            <span class="flex gap-1.5">
              <span class="size-2.5 rounded-full bg-white/25" />
              <span class="size-2.5 rounded-full bg-white/25" />
              <span class="size-2.5 rounded-full bg-white/25" />
            </span>
            <span class="mx-auto max-w-[70%] truncate rounded-md bg-white/10 px-3 py-0.5 text-xs text-ardoise-clair">
              {{ domain(product) }}
            </span>
            <span class="w-[2.625rem]" />
          </div>
          <div class="relative aspect-[16/10]">
            <AppImage
              v-if="product.preview"
              :media="product.preview"
              :sizes="featured ? '(min-width: 1024px) 680px, 100vw' : '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw'"
              class="absolute inset-0 size-full object-cover object-top"
            />
            <div v-else class="apercu-vide absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <span class="block overflow-hidden rounded-2xl ring-4 ring-white/10" :class="featured ? 'size-24' : 'size-20'">
                <AppImage v-if="product.logo" :media="product.logo" sizes="96px" class="size-full object-cover" />
                <span v-else class="flex size-full items-center justify-center bg-white/10 font-display text-4xl font-bold text-white">
                  {{ product.name.charAt(0) }}
                </span>
              </span>
              <span class="font-display font-semibold text-white" :class="featured ? 'text-2xl' : 'text-xl'">{{ product.name }}</span>
            </div>
          </div>
        </div>
      </NuxtLink>

      <div :class="featured ? '' : 'mt-6 flex flex-1 flex-col'">
        <div class="flex items-center gap-3">
          <span v-if="product.logo && product.preview" class="block size-10 shrink-0 overflow-hidden rounded-xl" aria-hidden="true">
            <AppImage :media="product.logo" sizes="40px" class="size-full object-cover" />
          </span>
          <span class="rounded-full bg-brume px-3 py-1 text-sm font-medium text-nuit">{{ t(`products.kind.${product.kind}`) }}</span>
        </div>
        <h3 class="mt-4" :class="featured ? 'text-3xl sm:text-4xl' : 'text-xl'">
          <NuxtLink :to="pagePath(product)" class="underline-offset-4 hover:underline">{{ product.name }}</NuxtLink>
        </h3>
        <p v-if="product.tagline" class="mt-3 text-ardoise" :class="featured ? 'max-w-prose text-lg leading-relaxed' : ''">
          {{ product.tagline }}
        </p>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-3" :class="featured ? 'mt-8' : 'mt-auto pt-6'">
          <AppButton :to="pagePath(product)" :size="featured ? 'lg' : 'md'">
            {{ t('products.discover') }}<span class="sr-only">&nbsp;{{ product.name }}</span>
          </AppButton>
          <a
            v-if="product.websiteUrl"
            :href="product.websiteUrl"
            target="_blank"
            rel="noopener"
            class="font-semibold underline underline-offset-4 hover:text-ardoise"
          >
            {{ t('products.visit') }}<span class="sr-only">&nbsp;{{ product.name }}</span>
          </a>
        </div>
      </div>
    </li>
  </ul>
</template>

<style scoped>
/* Sans capture : fine trame de points, plus claire au centre, derrière le logo. */
.apercu-vide {
  background-color: var(--color-encre);
  background-image:
    radial-gradient(circle at 50% 45%, rgb(255 255 255 / 0.09), transparent 60%),
    radial-gradient(rgb(255 255 255 / 0.12) 1px, transparent 1px);
  background-size:
    100% 100%,
    18px 18px;
}
</style>
