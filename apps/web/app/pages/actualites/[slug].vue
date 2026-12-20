<script setup lang="ts">
import type { PostDetail } from '#shared/types/site';

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();
const absolute = useAbsoluteUrl();

const { data } = await useApiPage<PostDetail>(() => `/public/posts/${route.params.slug}`);
const post = computed(() => data.value!);
const title = computed(() => post.value.title ?? '');

usePageSeo({
  title,
  description: () => post.value.excerpt || post.value.content,
  image: () => post.value.cover,
  type: 'article',
});

useHead(() => ({
  script: [
    {
      key: 'ld-article',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: title.value,
        datePublished: post.value.publishedAt,
        dateModified: post.value.updatedAt,
        image: post.value.cover ? [absolute(post.value.cover.src)] : undefined,
        author: { '@type': 'Organization', name: 'Pariso Tech', url: absolute('/') },
        publisher: { '@type': 'Organization', name: 'Pariso Tech', logo: absolute('/logo.png') },
      }),
    },
  ],
}));
</script>

<template>
  <article>
    <PageIntro
      :title="title"
      :lead="post.excerpt"
      :trail="[{ label: t('posts.title'), to: localePath('actualites') }]"
    >
      <template #before-title>
        <time :datetime="post.publishedAt" class="mt-10 block text-ardoise">{{ formatDate(post.publishedAt) }}</time>
      </template>
    </PageIntro>

    <div class="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-16">
      <div v-if="post.cover" class="overflow-hidden rounded-bloc bg-brume">
        <AppImage :media="post.cover" sizes="(min-width: 1280px) 1216px, 100vw" eager class="w-full" />
      </div>
      <ProseContent :source="post.content" markdown class="mt-14 max-w-[68ch] text-lg" />
      <p class="mt-16">
        <NuxtLink :to="localePath('actualites')" class="font-semibold underline underline-offset-4">
          {{ t('posts.all') }}
        </NuxtLink>
      </p>
    </div>
  </article>
</template>
