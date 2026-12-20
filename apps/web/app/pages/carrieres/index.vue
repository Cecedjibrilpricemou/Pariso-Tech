<script setup lang="ts">
import type { JobSummary } from '#shared/types/site';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();

const { data: jobs } = await useApi<JobSummary[]>('/public/jobs', { query: { locale } });

usePageSeo({ title: () => t('careers.title'), description: () => t('careers.lead') });
</script>

<template>
  <div>
    <PageIntro :title="t('careers.title')" :lead="t('careers.lead')" />

    <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
      <ul v-if="jobs?.length" class="max-w-4xl border-t border-trait">
        <li v-for="job in jobs" :key="job.slug" class="border-b border-trait">
          <NuxtLink
            :to="localePath({ name: 'carrieres-slug', params: { slug: job.slug } })"
            class="group flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 py-7"
          >
            <h2 class="text-2xl underline-offset-4 group-hover:underline">{{ job.title }}</h2>
            <p class="text-ardoise">
              {{ [job.contractType, job.location].filter(Boolean).join(', ') }}
              <template v-if="job.publishedAt">
                <span class="sr-only">, </span>
                <time :datetime="job.publishedAt" class="ml-4 text-sm">{{ formatDate(job.publishedAt) }}</time>
              </template>
            </p>
          </NuxtLink>
        </li>
      </ul>
      <p v-else class="max-w-2xl text-lg text-ardoise">{{ t('careers.empty') }}</p>

      <div class="mt-14 max-w-2xl">
        <h2 class="text-2xl">{{ t('careers.spontaneousTitle') }}</h2>
        <p class="mt-3 text-ardoise">{{ t('careers.spontaneousText') }}</p>
        <AppButton :to="localePath({ name: 'demande', query: { type: 'candidature' } })" variant="contour" class="mt-6">
          {{ t('careers.spontaneous') }}
        </AppButton>
      </div>
    </div>
  </div>
</template>
