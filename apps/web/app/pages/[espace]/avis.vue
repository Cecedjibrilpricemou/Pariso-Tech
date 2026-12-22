<script setup lang="ts">
import type { AdminReview, Page, ReviewStatus } from '#shared/types/admin';
import { Star } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Avis' });

const api = useAdminApi();
const admin = useAdminStore();

const TABS: { status: ReviewStatus; label: string; empty: string; emptyText?: string }[] = [
  { status: 'PENDING', label: 'À valider', empty: 'Aucun avis en attente.', emptyText: 'Les nouveaux avis laissés sur le site arriveront ici.' },
  {
    status: 'PUBLISHED',
    label: 'Publiés',
    empty: 'Aucun avis publié pour le moment.',
    emptyText: 'Un avis publié s’affiche sur l’accueil, dans le bloc « Avis ».',
  },
  { status: 'REJECTED', label: 'Refusés', empty: 'Aucun avis refusé.' },
];
const LIMIT = 30;

const tab = ref<ReviewStatus>('PENDING');
const reviews = ref<AdminReview[]>([]);
const total = ref(0);
const page = ref(1);
const loaded = ref(false);
const message = ref('');
const confirmDelete = ref<string | null>(null);

async function load(more = false) {
  page.value = more ? page.value + 1 : 1;
  try {
    const result = await api<Page<AdminReview>>('/admin/reviews', {
      query: { status: tab.value, page: page.value, limit: LIMIT },
    });
    reviews.value = more ? [...reviews.value, ...result.items] : result.items;
    total.value = result.total;
  } catch (e) {
    message.value = apiErrorMessage(e, 'Les avis n’ont pas pu être chargés.');
  } finally {
    loaded.value = true;
  }
}
onMounted(() => load());
watch(tab, () => {
  message.value = '';
  loaded.value = false;
  load();
});

const DONE: Record<ReviewStatus, string> = {
  PUBLISHED: 'Avis publié sur le site.',
  REJECTED: 'Avis refusé : il n’apparaît pas sur le site.',
  PENDING: 'Avis remis en attente.',
};

async function moderate(review: AdminReview, status: ReviewStatus) {
  message.value = '';
  try {
    await api(`/admin/reviews/${review.id}`, { method: 'PATCH', body: { status } });
    reviews.value = reviews.value.filter((r) => r.id !== review.id);
    total.value -= 1;
    message.value = `${review.authorName} : ${DONE[status]}`;
    admin.refreshCounts();
  } catch (e) {
    message.value = apiErrorMessage(e);
  }
}

async function remove(review: AdminReview) {
  try {
    await api(`/admin/reviews/${review.id}`, { method: 'DELETE' });
    reviews.value = reviews.value.filter((r) => r.id !== review.id);
    total.value -= 1;
    message.value = `Avis de ${review.authorName} supprimé.`;
    admin.refreshCounts();
  } catch (e) {
    message.value = apiErrorMessage(e);
  } finally {
    confirmDelete.value = null;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Avis"
      description="Les avis laissés sur le site n’y apparaissent qu’une fois publiés ici."
    />

    <div role="tablist" aria-label="Avis par état" class="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-white p-1">
      <button
        v-for="item in TABS"
        :id="`onglet-${item.status}`"
        :key="item.status"
        type="button"
        role="tab"
        :aria-selected="tab === item.status"
        aria-controls="liste-avis"
        class="flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 font-medium transition-colors duration-150"
        :class="tab === item.status ? 'bg-nuit text-white' : 'text-ardoise hover:text-nuit'"
        @click="tab = item.status"
      >
        {{ item.label }}
        <span
          v-if="item.status === 'PENDING' && admin.counts.pendingReviews"
          class="min-w-6 rounded-full bg-action px-1.5 text-center text-sm text-nuit"
        >
          {{ admin.counts.pendingReviews }}
        </span>
      </button>
    </div>

    <p class="mb-4 text-[0.9375rem]" role="status">{{ message }}</p>

    <div id="liste-avis" role="tabpanel" :aria-labelledby="`onglet-${tab}`">
      <ul v-if="reviews.length" class="space-y-4">
        <li v-for="review in reviews" :key="review.id" class="rounded-2xl bg-white p-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span class="font-semibold">{{ review.authorName }}</span>
              <StarRating :value="review.rating" />
            </div>
            <p class="text-sm text-ardoise">
              <time :datetime="review.createdAt">{{ formatDateTime(review.createdAt) }}</time>
              <template v-if="review.locale === 'en'">, en anglais</template>
            </p>
          </div>
          <p class="mt-3 max-w-[70ch] whitespace-pre-line">{{ review.comment }}</p>

          <div class="mt-5 flex flex-wrap items-center gap-3">
            <AppButton v-if="review.status !== 'PUBLISHED'" @click="moderate(review, 'PUBLISHED')">Publier</AppButton>
            <AppButton v-if="review.status === 'PENDING'" variant="contour" @click="moderate(review, 'REJECTED')">
              Refuser
            </AppButton>
            <AppButton v-if="review.status === 'PUBLISHED'" variant="contour" @click="moderate(review, 'REJECTED')">
              Retirer du site
            </AppButton>
            <span class="flex-1" />
            <template v-if="confirmDelete === review.id">
              <span class="text-sm text-ardoise">Supprimer définitivement ?</span>
              <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="remove(review)">
                Supprimer
              </button>
              <button type="button" class="font-medium underline underline-offset-4" @click="confirmDelete = null">Annuler</button>
            </template>
            <button
              v-else
              type="button"
              class="text-[0.9375rem] font-medium text-ardoise underline underline-offset-4 hover:text-nuit"
              @click="confirmDelete = review.id"
            >
              Supprimer
            </button>
          </div>
        </li>
      </ul>
      <AdminEmptyState
        v-else-if="loaded"
        :icon="Star"
        :title="TABS.find((t) => t.status === tab)!.empty"
        :text="TABS.find((t) => t.status === tab)!.emptyText"
        class="rounded-2xl bg-white"
      />
      <p v-else class="text-ardoise" role="status">Chargement…</p>

      <div v-if="reviews.length < total" class="mt-5 text-center">
        <AppButton variant="contour" @click="load(true)">Afficher plus d’avis</AppButton>
      </div>
    </div>
  </div>
</template>
