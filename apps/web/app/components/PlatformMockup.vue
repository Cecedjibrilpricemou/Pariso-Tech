<script setup lang="ts">
import type { ProductSummary } from '#shared/types/site';

/**
 * Aperçu d'une plateforme : la première capture dans un ordinateur (barre
 * d'adresse comprise), l'aperçu mobile dans un téléphone posé devant. Sans
 * capture, l'écran montre le logo et le nom. Décoratif : masqué aux lecteurs
 * d'écran, le nom et les liens sont donnés à côté.
 */
withDefaults(
  defineProps<{
    product: ProductSummary;
    /** Largeur affichée de l'écran, pour le choix de la variante. */
    screenSizes?: string;
    phoneSizes?: string;
    /** Visible dès l'ouverture de la page : chargée en priorité. */
    eager?: boolean;
  }>(),
  { screenSizes: '(min-width: 1024px) 340px, 90vw', phoneSizes: '110px', eager: false },
);
</script>

<template>
  <div class="scene relative flex aspect-[16/11] items-center overflow-hidden rounded-xl px-[8%]">
    <div class="ordinateur relative w-[84%]" :class="product.mobilePreview ? 'mr-auto' : 'mx-auto'">
      <div class="ecran rounded-t-[0.6rem] p-[2.2%] pb-[2.6%]">
        <div class="flex h-5 items-center gap-1.5 rounded-t-[0.2rem] bg-encre-profond px-2 sm:h-6">
          <span class="size-1.5 rounded-full bg-white/25" />
          <span class="size-1.5 rounded-full bg-white/25" />
          <span class="size-1.5 rounded-full bg-white/25" />
          <span class="mx-auto max-w-[70%] truncate rounded bg-white/10 px-2 text-[0.625rem] leading-4 text-ardoise-clair">
            {{ productDomain(product) }}
          </span>
          <span class="w-6" />
        </div>
        <div class="vue relative aspect-[16/10] overflow-hidden rounded-b-[0.2rem] bg-encre">
          <AppImage
            v-if="product.preview"
            :media="product.preview"
            :sizes="screenSizes"
            :eager="eager"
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
            :sizes="phoneSizes"
            class="absolute inset-0 size-full object-cover object-top"
          />
        </div>
      </div>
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
.group:hover .capture,
.scene:hover .capture {
  transform: translateY(min(0px, calc(-100% + 100cqh)));
}
@media (prefers-reduced-motion: reduce) {
  .capture {
    transition: none;
  }
  .group:hover .capture,
  .scene:hover .capture {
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
