<script setup lang="ts">
import type { JobDetail } from '#shared/types/site';

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();
const absolute = useAbsoluteUrl();

const { data } = await useApiPage<JobDetail>(() => `/public/jobs/${route.params.slug}`);
const job = computed(() => data.value!);
const title = computed(() => job.value.title ?? '');
const applyLink = computed(() =>
  localePath({ name: 'demande', query: { type: 'candidature', offre: job.value.slug } }),
);

usePageSeo({ title, description: () => job.value.description });

// Offre d'emploi lisible par Google (Google for Jobs).
useHead(() => ({
  script: [
    {
      key: 'ld-offre',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: title.value,
        description: renderMarkdown(job.value.description),
        datePosted: job.value.publishedAt ?? undefined,
        hiringOrganization: { '@type': 'Organization', name: 'Pariso Tech', sameAs: absolute('/') },
        jobLocation: {
          '@type': 'Place',
          address: {
            '@type': 'PostalAddress',
            addressLocality: job.value.location ?? 'Conakry',
            addressCountry: 'GN',
          },
        },
      }),
    },
  ],
}));
</script>

<template>
  <article>
    <PageIntro :title="title" :trail="[{ label: t('careers.title'), to: localePath('carrieres') }]">
      <dl class="mt-8 flex flex-wrap gap-x-12 gap-y-4">
        <div v-if="job.contractType">
          <dt class="text-sm text-ardoise">{{ t('careers.contract') }}</dt>
          <dd class="font-semibold">{{ job.contractType }}</dd>
        </div>
        <div v-if="job.location">
          <dt class="text-sm text-ardoise">{{ t('careers.location') }}</dt>
          <dd class="font-semibold">{{ job.location }}</dd>
        </div>
        <div v-if="job.publishedAt">
          <dt class="text-sm text-ardoise">{{ t('careers.published') }}</dt>
          <dd class="font-semibold">{{ formatDate(job.publishedAt) }}</dd>
        </div>
      </dl>
      <AppButton :to="applyLink" size="lg" class="mt-9">{{ t('careers.apply') }}</AppButton>
    </PageIntro>

    <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
      <ProseContent :source="job.description" class="max-w-[68ch] text-lg" />
      <AppButton :to="applyLink" size="lg" class="mt-12">{{ t('careers.apply') }}</AppButton>
    </div>
  </article>
</template>
