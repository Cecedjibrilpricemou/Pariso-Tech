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
 * L'aperçu est présenté dans un ordinateur (première capture), avec un
 * téléphone posé devant s'il y a un aperçu mobile. Sans capture, l'écran
 * montre le logo et le nom.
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
          <!-- Aperçu : la capture dans un ordinateur, le téléphone posé devant. -->
          <NuxtLink :to="pagePath(product)" class="block rounded-xl" tabindex="-1" aria-hidden="true">
            <div class="scene relative flex aspect-[16/11] items-center overflow-hidden rounded-xl px-[8%]">
              <div class="ordinateur relative w-[84%]" :class="product.mobilePreview ? 'mr-auto' : 'mx-auto'">
                <div class="ecran rounded-t-[0.6rem] p-[2.2%] pb-[2.6%]">
                  <div class="flex h-5 items-center gap-1.5 rounded-t-[0.2rem] bg-encre-profond px-2 sm:h-6">
                    <span class="size-1.5 rounded-full bg-white/25" />
                    <span class="size-1.5 rounded-full bg-white/25" />
                    <span class="size-1.5 rounded-full bg-white/25" />
                    <span class="mx-auto max-w-[70%] truncate rounded bg-white/10 px-2 text-[0.625rem] leading-4 text-ardoise-clair">
                      {{ domain(product) }}
                    </span>
                    <span class="w-6" />
                  </div>
                  <div class="vue relative aspect-[16/10] overflow-hidden rounded-b-[0.2rem] bg-encre">
                    <AppImage
                      v-if="product.preview"
                      :media="product.preview"
                      :sizes="single ? '(min-width: 768px) 560px, 90vw' : '(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw'"
                      class="capture absolute inset-x-0 top-0 h-auto min-h-full w-full object-cover object-top"
                    />
                    <div v-else class="apercu-vide absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                      <span class="block size-14 overflow-hidden rounded-2xl ring-4 ring-white/10">
                        <AppImage v-if="product.logo" :media="product.logo" sizes="56px" class="size-full object-cover" />
                        <span v-else class="flex size-full items-center justify-center bg-white/10 font-display text-2xl font-bold text-white">
                          {{ product.name.charAt(0) }}
                        </span>
                      </span>
                      <span class="font-display text-base font-semibold text-white">{{ product.name }}</span>
                    </div>
                  </div>
                </div>
                <div class="socle" />
              </div>
              <div v-if="product.mobilePreview" class="telephone absolute bottom-[7%] right-[5%] w-[21%]">
                <div class="coque rounded-[1.1rem] p-[5%] sm:rounded-[1.4rem]">
                  <div class="relative aspect-[390/844] overflow-hidden rounded-[0.8rem] bg-encre sm:rounded-[1rem]">
                    <AppImage
                      :media="product.mobilePreview"
                      :sizes="single ? '160px' : '110px'"
                      class="absolute inset-0 size-full object-cover object-top"
                    />
                  </div>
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
/* Scène bleu nuit, éclairée d'un halo doux derrière l'ordinateur. */
.scene {
  background-color: #0a1a33;
  background-image:
    radial-gradient(60% 55% at 45% 38%, rgb(255 255 255 / 0.12), transparent 70%),
    radial-gradient(45% 40% at 85% 95%, rgb(242 140 40 / 0.22), transparent 70%);
}

/* Cadre de l'écran : noir bleuté, un liseré clair sur le bord. */
.ecran {
  background: linear-gradient(#1c2636, #111a28);
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.1),
    0 30px 50px -25px rgb(0 0 0 / 0.7);
}

/* Socle en aluminium, plus large que l'écran, avec l'encoche d'ouverture. */
.socle {
  position: relative;
  margin-inline: -7%;
  padding-top: 3.2%;
  border-radius: 0 0 0.9rem 0.9rem / 0 0 0.5rem 0.5rem;
  background: linear-gradient(#e3e8ef, #a9b3c2 70%, #8a95a6);
  box-shadow: 0 18px 30px -14px rgb(0 0 0 / 0.75);
}
.socle::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 16%;
  height: 40%;
  transform: translateX(-50%);
  border-radius: 0 0 0.4rem 0.4rem;
  background: linear-gradient(#a9b3c2, #c6ced9);
}

/* Téléphone : coque sombre et reflet sur le bord. */
.coque {
  background: linear-gradient(145deg, #2a3547, #0d1522);
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.14),
    -18px 24px 40px -18px rgb(0 0 0 / 0.8);
}

/*
 * Au survol de la carte, une capture plus haute que l'écran défile lentement
 * jusqu'en bas (100cqh : hauteur de l'écran). Coupé si le visiteur réduit
 * les animations.
 */
.vue {
  container-type: size;
}
.capture {
  transition: transform 7s ease-in-out;
}
.group:hover .capture {
  transform: translateY(min(0px, calc(-100% + 100cqh)));
}
@media (prefers-reduced-motion: reduce) {
  .capture {
    transition: none;
  }
  .group:hover .capture {
    transform: none;
  }
}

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
