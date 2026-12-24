<script setup lang="ts">
import type { PostSummary } from '#shared/types/site';

defineProps<{ items: PostSummary[]; headingLevel?: 'h2' | 'h3' }>();
const localePath = useLocalePath();
const formatDate = useFormatDate();
</script>

<template>
  <ul class="grid gap-x-10 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
    <li v-for="post in items" :key="post.slug">
      <NuxtLink
        :to="localePath({ name: 'actualites-slug', params: { slug: post.slug } })"
        class="group block"
      >
        <div v-if="post.cover" class="mb-5 aspect-[16/10] overflow-hidden rounded-2xl bg-surface">
          <AppImage
            :media="post.cover"
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            class="size-full object-cover"
          />
        </div>
        <time :datetime="post.publishedAt" class="block text-sm text-ardoise">
          {{ formatDate(post.publishedAt) }}
        </time>
        <component :is="headingLevel ?? 'h3'" class="mt-1 text-xl underline-offset-4 group-hover:underline">
          {{ post.title }}
        </component>
        <p v-if="post.excerpt" class="mt-3 text-ardoise">{{ post.excerpt }}</p>
      </NuxtLink>
    </li>
  </ul>
</template>
