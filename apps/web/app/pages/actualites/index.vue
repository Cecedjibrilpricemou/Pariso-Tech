<script setup lang="ts">
import type { PostsPage } from '#shared/types/site';

const PER_PAGE = 12;
const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();

const page = computed(() => Math.max(1, Number.parseInt(String(route.query.page ?? '1'), 10) || 1));
const { data } = await useApi<PostsPage>('/public/posts', {
  query: { locale, page, limit: PER_PAGE },
});
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / PER_PAGE)));
const pageLink = (n: number) => localePath({ name: 'actualites', query: n > 1 ? { page: n } : {} });

usePageSeo({
  title: () => (page.value > 1 ? t('posts.titlePage', { page: page.value }) : t('posts.title')),
  description: () => t('posts.lead'),
});
</script>

<template>
  <div>
    <PageIntro :title="t('posts.title')" :lead="t('posts.lead')" />

    <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
      <HomePostList v-if="data?.items.length" :items="data.items" heading-level="h2" />
      <p v-else class="text-lg text-ardoise">{{ t('posts.empty') }}</p>

      <nav v-if="pages > 1" :aria-label="t('posts.pagination')" class="mt-16 flex items-center gap-6">
        <AppButton v-if="page > 1" :to="pageLink(page - 1)" variant="contour">{{ t('posts.previous') }}</AppButton>
        <span class="text-ardoise">{{ t('posts.pageOf', { page, pages }) }}</span>
        <AppButton v-if="page < pages" :to="pageLink(page + 1)" variant="contour">{{ t('posts.next') }}</AppButton>
      </nav>
    </div>
  </div>
</template>
