<script setup lang="ts">
import type { ProductDetail } from '#shared/types/site';

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();

const { data } = await useApiPage<ProductDetail>(() => `/public/products/${route.params.slug}`);
const product = computed(() => data.value!);
const domain = computed(() => productDomain(product.value));
const demoPath = computed(() => localePath({ name: 'demande', query: { type: 'demo', produit: product.value.slug } }));
/** Capture agrandie (à partir de 0), ou null. */
const viewing = ref<number | null>(null);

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
        <AppButton :to="demoPath" size="lg">
          {{ t('products.askDemo') }}
        </AppButton>
        <AppButton v-if="product.websiteUrl" :href="product.websiteUrl" variant="contour" size="lg" target="_blank" rel="noopener">
          {{ t('products.visit') }}
        </AppButton>
      </div>
      <template #aside>
        <PlatformMockup
          :product="{ ...product, preview: product.screenshots[0] ?? null }"
          screen-sizes="(min-width: 1280px) 520px, (min-width: 1024px) 42vw, 90vw"
          phone-sizes="140px"
          eager
          class="rounded-bloc shadow-[0_40px_80px_-40px_rgb(10_26_51/0.6)]"
        />
      </template>
    </PageIntro>

    <div class="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:py-20">
      <ProseContent v-if="product.description" :source="product.description" lines class="text-lg lg:col-span-8" />

      <aside
        aria-labelledby="en-bref"
        class="h-fit rounded-2xl bg-surface p-6 ring-1 ring-trait lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9 sm:p-7"
      >
        <h2 id="en-bref" class="text-xl">{{ t('products.brief') }}</h2>
        <dl class="mt-5 divide-y divide-trait">
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-ardoise">{{ t('products.type') }}</dt>
            <dd class="font-medium">{{ t(`products.kind.${product.kind}`) }}</dd>
          </div>
          <div v-if="product.websiteUrl" class="flex justify-between gap-4 py-3">
            <dt class="text-ardoise">{{ t('products.site') }}</dt>
            <dd class="min-w-0 truncate font-medium">
              <a :href="product.websiteUrl" target="_blank" rel="noopener" class="underline underline-offset-4 hover:text-ardoise">{{ domain }}</a>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-ardoise">{{ t('products.updated') }}</dt>
            <dd class="font-medium"><time :datetime="product.updatedAt">{{ formatDate(product.updatedAt) }}</time></dd>
          </div>
        </dl>
        <AppButton :to="demoPath" class="mt-5 w-full">{{ t('products.askDemo') }}</AppButton>
      </aside>

      <section v-if="product.screenshots.length" class="lg:col-span-12" aria-labelledby="captures">
        <h2 id="captures" class="text-2xl">{{ t('products.screenshots') }}</h2>
        <!-- 2 par ligne ; une dernière capture seule est centrée. -->
        <ul class="mt-8 flex flex-wrap justify-center gap-8">
          <li v-for="(shot, i) in product.screenshots" :key="i" class="w-full md:w-[calc((100%-2rem)/2)]">
            <button
              type="button"
              class="group block w-full overflow-hidden rounded-2xl bg-encre text-left ring-1 ring-trait transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgb(10_26_51/0.5)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              :aria-label="t('products.enlarge', { n: i + 1 })"
              @click="viewing = i"
            >
              <span class="flex h-8 items-center gap-1.5 bg-encre-profond px-3" aria-hidden="true">
                <span class="size-2 rounded-full bg-white/25" />
                <span class="size-2 rounded-full bg-white/25" />
                <span class="size-2 rounded-full bg-white/25" />
                <span class="mx-auto max-w-[70%] truncate rounded bg-white/10 px-2.5 text-xs leading-5 text-ardoise-clair">{{ domain }}</span>
                <span class="w-8" />
              </span>
              <span class="relative block aspect-[16/10] overflow-hidden">
                <AppImage :media="shot" sizes="(min-width: 768px) 600px, 100vw" class="absolute inset-0 size-full object-cover object-top" />
                <span class="absolute inset-0 bg-encre/0 transition-colors duration-300 group-hover:bg-encre/10" />
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>

    <ScreenshotViewer v-model="viewing" :shots="product.screenshots" :name="product.name" :domain="domain" />

    <CtaBand :title="t('products.ctaTitle', { name: product.name })" :text="t('products.ctaText')" />
  </article>
</template>
