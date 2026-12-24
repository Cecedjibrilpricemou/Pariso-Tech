<script setup lang="ts">
import type { PostsPage } from '#shared/types/site';
import { Newspaper } from '@lucide/vue';

const PER_PAGE = 12;
const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const site = useSiteStore();
const photo = computed(() => sitePhoto('news', site.pageImage('news'), t('posts.photo')));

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
    <PageIntro :title="t('posts.title')" :lead="t('posts.lead')" :image="photo" />

    <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
      <HomePostList v-if="data?.items.length" :items="data.items" heading-level="h2" />
      <div v-else class="flex max-w-3xl flex-col gap-6 rounded-bloc bg-brume p-8 sm:flex-row sm:p-10">
        <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-surface text-nuit" aria-hidden="true">
          <Newspaper class="size-7" :stroke-width="1.75" />
        </span>
        <div>
          <h2 class="text-2xl">{{ t('posts.empty') }}</h2>
          <p class="mt-3 text-ardoise">{{ t('posts.emptyText') }}</p>
          <AppButton :to="{ path: localePath('/'), hash: '#plateformes' }" variant="contour" class="mt-6">
            {{ t('home.discover') }}
          </AppButton>
        </div>
      </div>

      <nav v-if="pages > 1" :aria-label="t('posts.pagination')" class="mt-16 flex items-center gap-6">
        <AppButton v-if="page > 1" :to="pageLink(page - 1)" variant="contour">{{ t('posts.previous') }}</AppButton>
        <span class="text-ardoise">{{ t('posts.pageOf', { page, pages }) }}</span>
        <AppButton v-if="page < pages" :to="pageLink(page + 1)" variant="contour">{{ t('posts.next') }}</AppButton>
      </nav>
    </div>
  </div>
</template>
