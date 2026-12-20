<script setup lang="ts">
import type { ProjectDetail } from '#shared/types/site';

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();

const { data } = await useApiPage<ProjectDetail>(() => `/public/projects/${route.params.slug}`);
const project = computed(() => data.value!);
const title = computed(() => project.value.title ?? project.value.clientName);

usePageSeo({
  title,
  description: () => project.value.description,
  image: () => project.value.cover,
});
</script>

<template>
  <article>
    <PageIntro
      :title="title"
      :trail="[{ label: t('nav.projects'), to: { path: localePath('/'), hash: '#projets' } }]"
    >
      <dl class="mt-8 flex flex-wrap gap-x-12 gap-y-4">
        <div>
          <dt class="text-sm text-ardoise">{{ t('projects.client') }}</dt>
          <dd class="font-semibold">{{ project.clientName }}</dd>
        </div>
        <div v-if="project.sector">
          <dt class="text-sm text-ardoise">{{ t('projects.sector') }}</dt>
          <dd class="font-semibold">{{ project.sector }}</dd>
        </div>
        <div v-if="project.completedAt">
          <dt class="text-sm text-ardoise">{{ t('projects.completedAt') }}</dt>
          <dd class="font-semibold">{{ formatDate(project.completedAt) }}</dd>
        </div>
      </dl>
    </PageIntro>

    <div class="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-16">
      <div v-if="project.cover" class="overflow-hidden rounded-bloc bg-brume">
        <AppImage :media="project.cover" sizes="(min-width: 1280px) 1216px, 100vw" eager class="w-full" />
      </div>

      <ProseContent v-if="project.description" :source="project.description" class="mt-14 max-w-[68ch] text-lg" />

      <ul v-if="project.images.length" class="mt-16 grid gap-8 md:grid-cols-2">
        <li v-for="(image, i) in project.images" :key="i" class="overflow-hidden rounded-2xl bg-brume">
          <AppImage :media="image" sizes="(min-width: 768px) 50vw, 100vw" class="w-full" />
        </li>
      </ul>
    </div>

    <CtaBand :title="t('projects.ctaTitle')" :text="t('projects.ctaText')" />
  </article>
</template>
