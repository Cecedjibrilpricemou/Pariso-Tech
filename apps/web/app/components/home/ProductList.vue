<script setup lang="ts">
import type { ProductSummary } from '#shared/types/site';

/**
 * Plateformes et applications de l'accueil, en grille de cartes :
 * 3 par ligne sur grand écran, 2 sur tablette, 1 sur téléphone. Les cartes
 * d'une ligne ont la même hauteur ; une dernière ligne incomplète est
 * centrée (pas de trou à droite). Une seule plateforme : une carte en
 * largeur, aperçu à gauche et texte à droite.
 *
 * Au-delà de 6, les suivantes sont repliées derrière « Tout afficher » :
 * elles restent dans la page (lues par les moteurs de recherche).
 *
 * L'aperçu est présenté dans une fenêtre de navigateur ; sans capture, la
 * fenêtre montre le logo et le nom.
 */
const props = defineProps<{ items: ProductSummary[] }>();
const { t } = useI18n();
const localePath = useLocalePath();

/** Cartes visibles avant « Tout afficher » : deux lignes de 3. */
const FIRST = 6;
const expanded = ref(false);
const hidden = computed(() => Math.max(0, props.items.length - FIRST));

const single = computed(() => props.items.length === 1);

/** Largeur d'une carte selon le nombre de colonnes (écart de 2 rem). */
const width = computed(() => {
  if (single.value) return 'w-full';
  const two = 'w-full sm:w-[calc((100%-2rem)/2)]';
  // Deux plateformes : deux colonnes, sans troisième colonne vide.
  return props.items.length === 2 ? two : `${two} lg:w-[calc((100%-4rem)/3)]`;
});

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
  <div>
    <ul id="liste-plateformes" class="flex flex-wrap justify-center gap-8">
      <li
        v-for="(product, index) in items"
        v-show="expanded || index < FIRST"
        :key="product.slug"
        class="group flex"
        :class="width"
      >
        <article
          class="flex w-full flex-col rounded-2xl bg-surface p-3 shadow-[0_24px_48px_-32px_rgb(10_26_51/0.45)] ring-1 ring-trait transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:p-4"
          :class="single ? 'gap-6 md:grid md:grid-cols-[1.1fr_1fr] md:items-center md:gap-10' : ''"
        >
          <!-- Aperçu dans une fenêtre de navigateur -->
          <NuxtLink :to="pagePath(product)" class="block rounded-xl" tabindex="-1" aria-hidden="true">
            <div class="overflow-hidden rounded-xl bg-encre ring-1 ring-nuit/10">
              <div class="flex h-7 items-center gap-2 border-b border-white/10 bg-encre-profond px-3">
                <span class="flex gap-1">
                  <span class="size-2 rounded-full bg-white/25" />
                  <span class="size-2 rounded-full bg-white/25" />
                  <span class="size-2 rounded-full bg-white/25" />
                </span>
                <span class="mx-auto max-w-[70%] truncate rounded bg-white/10 px-2.5 py-px text-[0.6875rem] text-ardoise-clair">
                  {{ domain(product) }}
                </span>
                <span class="w-7" />
              </div>
              <div class="relative aspect-[2/1] sm:aspect-[16/9]">
                <AppImage
                  v-if="product.preview"
                  :media="product.preview"
                  :sizes="single ? '(min-width: 768px) 640px, 100vw' : '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw'"
                  class="absolute inset-0 size-full object-cover object-top"
                />
                <div v-else class="apercu-vide absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <span class="block size-16 overflow-hidden rounded-2xl ring-4 ring-white/10">
                    <AppImage v-if="product.logo" :media="product.logo" sizes="64px" class="size-full object-cover" />
                    <span v-else class="flex size-full items-center justify-center bg-white/10 font-display text-3xl font-bold text-white">
                      {{ product.name.charAt(0) }}
                    </span>
                  </span>
                  <span class="font-display text-lg font-semibold text-white">{{ product.name }}</span>
                </div>
              </div>
            </div>
          </NuxtLink>

          <div class="flex flex-1 flex-col px-1 pb-1" :class="single ? 'md:py-4 md:pr-4' : 'pt-5'">
            <div class="flex items-center gap-3">
              <span v-if="product.logo && product.preview" class="block size-9 shrink-0 overflow-hidden rounded-lg" aria-hidden="true">
                <AppImage :media="product.logo" sizes="36px" class="size-full object-cover" />
              </span>
              <span class="rounded-full bg-brume px-3 py-1 text-sm font-medium text-nuit">{{ t(`products.kind.${product.kind}`) }}</span>
            </div>
            <h3 class="mt-3" :class="single ? 'text-2xl sm:text-3xl' : 'text-xl'">
              <NuxtLink :to="pagePath(product)" class="underline-offset-4 hover:underline">{{ product.name }}</NuxtLink>
            </h3>
            <p
              v-if="product.tagline"
              class="mt-2 text-ardoise"
              :class="single ? 'line-clamp-4 max-w-prose text-lg leading-relaxed' : 'line-clamp-3'"
            >
              {{ product.tagline }}
            </p>
            <div class="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-6">
              <AppButton :to="pagePath(product)">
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
        </article>
      </li>
    </ul>

    <div v-if="hidden" class="mt-10 flex justify-center">
      <AppButton variant="contour" :aria-expanded="expanded" aria-controls="liste-plateformes" @click="expanded = !expanded">
        {{ expanded ? t('products.showLess') : t('products.showAll', { n: items.length }) }}
      </AppButton>
    </div>
  </div>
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
