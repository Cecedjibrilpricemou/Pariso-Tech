<script setup lang="ts">
import type { HomeResponse, HomeSectionKey } from '#shared/types/site';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const siteUrl = useSiteUrl();
const site = useSiteStore();

// Tout l'accueil en une requête ; textes modifiables dans le back office.
const { data } = await useApi<HomeResponse>('/public/home', {
  query: { locale },
});

const headline = computed(() => data.value?.settings.hero.headline || t('home.heroHeadline'));
const subheadline = computed(
  () => data.value?.settings.hero.subheadline || t('home.heroSubheadline'),
);

/** Ancres utilisées par le menu de l'en-tête. */
const ANCHORS: Partial<Record<HomeSectionKey, string>> = {
  products: 'plateformes',
  services: 'services',
  projects: 'projets',
  posts: 'actualites',
};
const TONES: Partial<Record<HomeSectionKey, 'brume'>> = {
  services: 'brume',
  reviews: 'brume',
  posts: 'brume',
};

/** Blocs visibles, dans l'ordre du back office ; un bloc vide n'est pas affiché. */
const sections = computed(() => {
  const home = data.value;
  if (!home) return [];
  const filled: Record<Exclude<HomeSectionKey, 'hero'>, boolean> = {
    key_figures: !!home.keyFigures?.length,
    products: !!home.products?.length,
    services: !!home.services?.length,
    projects: !!home.projects?.length,
    testimonials: !!home.testimonials?.length,
    reviews: home.reviews !== null, // toujours utile : on peut y laisser un avis
    partners: !!home.partners?.length,
    values: !!home.values?.length,
    posts: !!home.posts?.length,
    faq: !!home.faqs?.length,
  };
  return home.sections
    .filter((s): s is typeof s & { key: Exclude<HomeSectionKey, 'hero'> } => s.key !== 'hero')
    .filter((s) => filled[s.key])
    .map((s) => ({
      ...s,
      title: s.title || t(`sections.${s.key}`),
      id: ANCHORS[s.key],
      tone: (TONES[s.key] ?? 'clair') as 'clair' | 'brume',
    }));
});

usePageSeo({ title: () => t('home.title'), description: subheadline });

// Fiche entreprise pour les moteurs de recherche.
useHead(() => ({
  script: [
    {
      key: 'ld-organisation',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Pariso Tech',
        url: `${siteUrl}/`,
        logo: `${siteUrl}/logo.png`,
        description: subheadline.value,
        email: site.contact.email || undefined,
        telephone: site.contact.phone || undefined,
        sameAs: site.socials.map((s) => s.url),
      }),
    },
  ],
}));
</script>

<template>
  <div>
    <HomeHero :headline="headline" :subheadline="subheadline" />

    <template v-if="data">
      <HomeSection
        v-for="section in sections"
        :id="section.id"
        :key="section.key"
        :name="section.key"
        :title="section.title"
        :subtitle="section.subtitle"
        :tone="section.tone"
      >
        <template v-if="section.key === 'posts'" #action>
          <NuxtLink :to="localePath('actualites')" class="font-semibold underline underline-offset-4">
            {{ t('posts.all') }}
          </NuxtLink>
        </template>

        <HomeKeyFigures v-if="section.key === 'key_figures'" :items="data.keyFigures!" />
        <HomeProductList v-else-if="section.key === 'products'" :items="data.products!" />
        <HomeServiceList v-else-if="section.key === 'services'" :items="data.services!" />
        <HomeProjectGrid v-else-if="section.key === 'projects'" :items="data.projects!" />
        <HomeTestimonialList v-else-if="section.key === 'testimonials'" :items="data.testimonials!" />
        <HomeReviewsBlock v-else-if="section.key === 'reviews'" :summary="data.reviews!" />
        <HomePartnerLogos v-else-if="section.key === 'partners'" :items="data.partners!" />
        <HomeValueList v-else-if="section.key === 'values'" :items="data.values!" />
        <HomePostList v-else-if="section.key === 'posts'" :items="data.posts!" />
        <HomeFaqList v-else-if="section.key === 'faq'" :items="data.faqs!" />
      </HomeSection>
    </template>

    <div class="pt-4">
      <CtaBand />
    </div>
  </div>
</template>
