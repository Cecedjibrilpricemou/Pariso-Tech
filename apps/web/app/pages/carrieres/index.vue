<script setup lang="ts">
import type { JobSummary } from '#shared/types/site';
import { BriefcaseBusiness } from '@lucide/vue';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();
const site = useSiteStore();
const photo = computed(() => sitePhoto('careers', site.pageImage('careers'), t('careers.photo')));

const { data: jobs } = await useApi<JobSummary[]>('/public/jobs', { query: { locale } });

usePageSeo({ title: () => t('careers.title'), description: () => t('careers.lead') });
</script>

<template>
  <div>
    <PageIntro :title="t('careers.title')" :lead="t('careers.lead')" :image="photo" />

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
      <div v-else class="flex max-w-4xl items-start gap-5">
        <span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-brume text-nuit" aria-hidden="true">
          <BriefcaseBusiness class="size-6" :stroke-width="1.75" />
        </span>
        <div>
          <p class="text-xl font-semibold">{{ t('careers.empty') }}</p>
          <p class="mt-1.5 text-ardoise">{{ t('careers.emptyText') }}</p>
        </div>
      </div>

      <div class="sur-fond-sombre mt-14 max-w-4xl rounded-bloc bg-encre p-8 text-white sm:p-10">
        <h2 class="text-2xl sm:text-3xl">{{ t('careers.spontaneousTitle') }}</h2>
        <p class="mt-3 max-w-xl text-white/80">{{ t('careers.spontaneousText') }}</p>
        <AppButton :to="localePath({ name: 'demande', query: { type: 'candidature' } })" class="mt-7">
          {{ t('careers.spontaneous') }}
        </AppButton>
      </div>
    </div>
  </div>
</template>
