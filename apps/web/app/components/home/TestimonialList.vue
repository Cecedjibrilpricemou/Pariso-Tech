<script setup lang="ts">
import type { Testimonial } from '#shared/types/site';

defineProps<{ items: Testimonial[] }>();
</script>

<template>
  <ul class="grid gap-x-12 gap-y-14 lg:grid-cols-2">
    <li v-for="item in items" :key="item.id">
      <figure class="flex h-full flex-col">
        <svg viewBox="0 0 32 24" class="mb-5 h-6 w-8 text-action" aria-hidden="true">
          <path
            fill="currentColor"
            d="M0 24V14.4C0 6.6 4.2 1.8 12 0l1.6 3.4C9.4 4.8 7.4 7.4 7.2 11H13v13zm19 0V14.4C19 6.6 23.2 1.8 31 0l1.6 3.4c-4.2 1.4-6.2 4-6.4 7.6H32v13z"
          />
        </svg>
        <blockquote class="text-xl leading-relaxed">{{ item.quote }}</blockquote>
        <div v-if="item.videoUrl" class="mt-6">
          <VideoFacade :url="item.videoUrl" :title="item.authorName" />
        </div>
        <figcaption class="mt-auto flex items-center gap-4 pt-8">
          <AppImage
            v-if="item.photo"
            :media="item.photo"
            sizes="56px"
            class="size-14 shrink-0 rounded-full object-cover"
          />
          <span class="min-w-0">
            <span class="block font-semibold">{{ item.authorName }}</span>
            <span v-if="item.authorRole || item.companyName" class="block text-ardoise">
              {{ [item.authorRole, item.companyName].filter(Boolean).join(', ') }}
            </span>
          </span>
          <AppImage
            v-if="item.companyLogo"
            :media="item.companyLogo"
            sizes="96px"
            class="ml-auto h-8 w-auto max-w-24 object-contain"
          />
        </figcaption>
      </figure>
    </li>
  </ul>
</template>
