<script setup lang="ts">
import type { ReviewsSummary } from '#shared/types/site';

defineProps<{ summary: ReviewsSummary }>();
const { t, n } = useI18n();
const formatDate = useFormatDate();

// Le formulaire s'ouvre à la demande : la section reste légère sans avis.
const writing = ref(false);
async function openForm() {
  writing.value = true;
  await nextTick();
  document.getElementById('avis-nom')?.focus();
}
</script>

<template>
  <div class="grid gap-12 lg:grid-cols-12">
    <div :class="summary.items.length ? 'lg:col-span-5' : 'lg:col-span-6'">
      <div v-if="summary.count && summary.average !== null" class="mb-10">
        <p class="font-display text-6xl font-bold tracking-tight">
          {{ n(summary.average, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }}<span
            class="text-3xl text-ardoise"
          >&#8201;/&#8201;5</span>
        </p>
        <div class="mt-3 flex items-center gap-3">
          <StarRating :value="summary.average" size="lg" />
          <span class="text-ardoise">{{ t('reviews.count', { count: summary.count }, summary.count) }}</span>
        </div>
      </div>
      <p v-else class="mb-8 max-w-md text-lg text-ardoise">{{ t('reviews.empty') }}</p>
      <AppButton v-if="!writing" variant="contour" @click="openForm">{{ t('reviews.form.title') }}</AppButton>
      <HomeReviewForm v-else />
    </div>

    <ul v-if="summary.items.length" class="lg:col-span-7">
      <li v-for="review in summary.items" :key="review.id" class="border-t border-trait py-7 first:border-t-0 first:pt-0">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span class="font-semibold">{{ review.authorName }}</span>
          <StarRating :value="review.rating" />
          <time :datetime="review.createdAt" class="text-sm text-ardoise">{{ formatDate(review.createdAt) }}</time>
        </div>
        <p class="mt-3 whitespace-pre-line">{{ review.comment }}</p>
      </li>
    </ul>
  </div>
</template>
