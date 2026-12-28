<script setup lang="ts">
import type { ProductDetail } from '#shared/types/site';

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();

const { data } = await useApiPage<ProductDetail>(() => `/public/products/${route.params.slug}`);
const product = computed(() => data.value!);

usePageSeo({
  title: () => product.value.name,
  description: () => product.value.tagline || product.value.description,
  image: () => product.value.screenshots[0] ?? product.value.logo,
});

// Fiche de la plateforme pour les moteurs de recherche : son nom, son site et
// son éditeur. Google relie ainsi « OmniCare » ou « Nimba Jobs » à leur
// propre site et à Pariso Tech.
const siteUrl = useSiteUrl();
useHead(() => ({
  script: [
    {
      key: 'ld-plateforme',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: product.value.name,
        url: product.value.websiteUrl || undefined,
        description: product.value.tagline || undefined,
        operatingSystem: 'Web',
        publisher: { '@type': 'Organization', name: 'Pariso Tech', url: `${siteUrl}/` },
      }),
    },
  ],
}));
</script>

<template>
  <article>
    <PageIntro
      :title="product.name"
      :lead="product.tagline"
      :trail="[{ label: t('nav.platforms'), to: { path: localePath('/'), hash: '#plateformes' } }]"
    >
      <template #before-title>
        <div class="mt-10 flex items-center gap-5">
          <span class="block size-20 overflow-hidden rounded-2xl bg-encre">
            <AppImage v-if="product.logo" :media="product.logo" sizes="80px" eager class="size-full object-cover" />
            <span v-else class="flex size-full items-center justify-center font-display text-3xl font-bold text-white" aria-hidden="true">
              {{ product.name.charAt(0) }}
            </span>
          </span>
          <span class="text-ardoise">{{ t(`products.kind.${product.kind}`) }}</span>
        </div>
      </template>
      <div class="mt-9 flex flex-wrap gap-4">
        <AppButton :to="localePath({ name: 'demande', query: { type: 'demo', produit: product.slug } })" size="lg">
          {{ t('products.askDemo') }}
        </AppButton>
        <AppButton v-if="product.websiteUrl" :href="product.websiteUrl" variant="contour" size="lg" target="_blank" rel="noopener">
          {{ t('products.visit') }}
        </AppButton>
      </div>
    </PageIntro>

    <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
      <ProseContent v-if="product.description" :source="product.description" class="max-w-[68ch] text-lg" />

      <section v-if="product.screenshots.length" class="mt-16" aria-labelledby="captures">
        <h2 id="captures" class="text-2xl">{{ t('products.screenshots') }}</h2>
        <ul class="mt-8 grid gap-8 md:grid-cols-2">
          <li v-for="(shot, i) in product.screenshots" :key="i" class="overflow-hidden rounded-2xl border border-trait bg-brume">
            <AppImage :media="shot" sizes="(min-width: 768px) 50vw, 100vw" class="w-full" />
          </li>
        </ul>
      </section>
    </div>

    <CtaBand :title="t('products.ctaTitle', { name: product.name })" :text="t('products.ctaText')" />
  </article>
</template>
