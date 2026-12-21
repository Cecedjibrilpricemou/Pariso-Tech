<script setup lang="ts">
import type { AdminRequestSummary, AdminSlot, AnalyticsSummary, Page } from '#shared/types/admin';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Tableau de bord' });

const api = useAdminApi();
const base = useAdminBase();
const admin = useAdminStore();

const PERIODS = [7, 30, 90];
const days = ref(30);
const summary = ref<AnalyticsSummary | null>(null);
const latest = ref<AdminRequestSummary[]>([]);
const demos = ref<AdminSlot[]>([]);
const error = ref('');

async function loadSummary() {
  try {
    summary.value = await api<AnalyticsSummary>('/admin/analytics/summary', { query: { days: days.value } });
  } catch (e) {
    error.value = apiErrorMessage(e, 'Les statistiques n’ont pas pu être chargées.');
  }
}

onMounted(async () => {
  try {
    const [requests, slots] = await Promise.all([
      api<Page<AdminRequestSummary>>('/admin/requests', { query: { status: 'NEW', limit: 6 } }),
      api<AdminSlot[]>('/admin/demo-slots', { query: { days: 14 } }),
      loadSummary(),
    ]);
    latest.value = requests.items;
    const now = Date.now();
    demos.value = slots.filter(
      (s) => s.appointment?.status === 'BOOKED' && new Date(s.endsAt).getTime() > now,
    );
  } catch (e) {
    error.value = apiErrorMessage(e, 'Le tableau de bord n’a pas pu être chargé.');
  }
});
watch(days, loadSummary);

const figures = computed(() => {
  const s = summary.value;
  if (!s) return [];
  const percent = (v: number | null) => (v === null ? '–' : `${v.toLocaleString('fr-FR')} %`);
  return [
    { label: 'Visites', value: s.visits.total.toLocaleString('fr-FR') },
    { label: 'Demandes reçues', value: s.requests.total.toLocaleString('fr-FR') },
    { label: 'Demandes pour 100 visites', value: percent(s.requests.conversionRate) },
    {
      label: 'Demandes gagnées',
      value: percent(s.requests.winRate),
      hint: s.requests.won + s.requests.lost ? `${s.requests.won} sur ${s.requests.won + s.requests.lost} clôturées` : 'Aucune clôturée',
    },
  ];
});

const byType = computed(() => {
  const counts = summary.value?.requests.byType ?? {};
  const rows = Object.keys(TYPE_LABELS).map((type) => ({ label: TYPE_LABELS[type]!, count: counts[type] ?? 0 }));
  const max = Math.max(1, ...rows.map((r) => r.count));
  return rows.map((r) => ({ ...r, width: (r.count / max) * 100 }));
});

const byService = computed(() => {
  const rows = summary.value?.requests.byService ?? [];
  const max = Math.max(1, ...rows.map((r) => r.count));
  return rows.slice(0, 6).map((r) => ({ label: r.title, count: r.count, width: (r.count / max) * 100 }));
});
</script>

<template>
  <div>
    <AdminPageHeader title="Tableau de bord" description="Ce qui attend une réponse, et l’activité du site.">
      <template #actions>
        <label for="periode" class="text-[0.9375rem] text-ardoise">Période</label>
        <select id="periode" v-model="days" class="champ w-auto min-w-40">
          <option v-for="p in PERIODS" :key="p" :value="p">{{ p }} derniers jours</option>
        </select>
      </template>
    </AdminPageHeader>

    <p v-if="error" role="alert" class="mb-6 rounded-md bg-white px-4 py-3 font-medium text-erreur">{{ error }}</p>

    <NuxtLink
      v-if="admin.counts.pendingReviews"
      :to="`${base}/avis`"
      class="mb-6 flex items-center justify-between gap-4 rounded-xl bg-white px-5 py-4 font-medium hover:bg-white/70"
    >
      <span>
        {{ admin.counts.pendingReviews }} avis
        {{ admin.counts.pendingReviews > 1 ? 'attendent' : 'attend' }} votre validation
      </span>
      <span class="underline underline-offset-4">Voir les avis</span>
    </NuxtLink>

    <!-- À traiter -->
    <div class="grid gap-6 xl:grid-cols-2">
      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-nouvelles">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="titre-nouvelles" class="text-xl">Nouvelles demandes</h2>
          <NuxtLink :to="`${base}/demandes`" class="text-[0.9375rem] font-medium underline underline-offset-4">
            Toutes les demandes
          </NuxtLink>
        </div>
        <ul v-if="latest.length" class="mt-4 divide-y divide-trait">
          <li v-for="r in latest" :key="r.id">
            <NuxtLink :to="`${base}/demandes/${r.id}`" class="group flex items-center justify-between gap-4 py-3">
              <span class="min-w-0">
                <span class="block truncate font-medium group-hover:underline">
                  {{ r.fullName }}<template v-if="r.companyName">, {{ r.companyName }}</template>
                </span>
                <span class="block text-sm text-ardoise">{{ TYPE_LABELS[r.type] }}, réponse {{ CHANNEL_PHRASES[r.channel] }}</span>
              </span>
              <time :datetime="r.createdAt" class="shrink-0 text-sm text-ardoise">{{ formatAgo(r.createdAt) }}</time>
            </NuxtLink>
          </li>
        </ul>
        <p v-else class="mt-4 text-ardoise">Aucune nouvelle demande. Tout est à jour.</p>
      </section>

      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-demos">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="titre-demos" class="text-xl">Prochaines démos</h2>
          <NuxtLink :to="`${base}/creneaux`" class="text-[0.9375rem] font-medium underline underline-offset-4">
            Créneaux
          </NuxtLink>
        </div>
        <ul v-if="demos.length" class="mt-4 divide-y divide-trait">
          <li v-for="slot in demos.slice(0, 6)" :key="slot.id">
            <NuxtLink
              :to="`${base}/demandes/${slot.appointment!.request.id}`"
              class="group flex items-center justify-between gap-4 py-3"
            >
              <span class="min-w-0">
                <span class="block truncate font-medium group-hover:underline">{{ slot.appointment!.request.fullName }}</span>
                <span v-if="slot.appointment!.request.companyName" class="block truncate text-sm text-ardoise">
                  {{ slot.appointment!.request.companyName }}
                </span>
              </span>
              <time :datetime="slot.startsAt" class="shrink-0 text-right text-sm">
                <span class="block first-letter:uppercase">{{ formatDay(slot.startsAt) }}</span>
                <span class="block text-ardoise">{{ formatTime(slot.startsAt) }}</span>
              </time>
            </NuxtLink>
          </li>
        </ul>
        <p v-else class="mt-4 text-ardoise">Aucune démo réservée dans les 14 prochains jours.</p>
      </section>
    </div>

    <!-- Activité -->
    <h2 class="mt-12 mb-4 text-2xl">Activité sur {{ days }} jours</h2>
    <template v-if="summary">
      <dl class="grid gap-px overflow-hidden rounded-2xl bg-trait sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="f in figures" :key="f.label" class="bg-white p-6">
          <dt class="text-[0.9375rem] text-ardoise">{{ f.label }}</dt>
          <dd class="mt-2 font-display text-4xl font-bold tracking-tight">{{ f.value }}</dd>
          <dd v-if="f.hint" class="mt-1 text-sm text-ardoise">{{ f.hint }}</dd>
        </div>
      </dl>

      <div class="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-visites">
          <h3 id="titre-visites" class="mb-8 text-lg">Visites par jour</h3>
          <AdminVisitsChart :days="summary.visits.byDay" />
        </section>
        <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-pages">
          <h3 id="titre-pages" class="text-lg">Pages les plus vues</h3>
          <ol v-if="summary.visits.topPages.length" class="mt-4 space-y-2.5">
            <li v-for="p in summary.visits.topPages" :key="p.path" class="flex justify-between gap-4 text-[0.9375rem]">
              <span class="min-w-0 truncate" :title="p.path">{{ p.path }}</span>
              <span class="shrink-0 font-medium tabular-nums">{{ p.views.toLocaleString('fr-FR') }}</span>
            </li>
          </ol>
          <p v-else class="mt-4 text-ardoise">Pas encore de visite sur cette période.</p>
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section v-for="block in [
          { id: 'type', title: 'Demandes par type', rows: byType },
          { id: 'service', title: 'Demandes par service', rows: byService },
        ]" :key="block.id" class="rounded-2xl bg-white p-6" :aria-labelledby="`titre-${block.id}`">
          <h3 :id="`titre-${block.id}`" class="text-lg">{{ block.title }}</h3>
          <ul v-if="block.rows.length" class="mt-5 space-y-3">
            <li v-for="row in block.rows" :key="row.label" class="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-3 text-[0.9375rem]">
              <span class="truncate" :title="row.label">{{ row.label }}</span>
              <span class="h-2.5 rounded-r-[4px] bg-brume" aria-hidden="true">
                <span class="block h-full rounded-r-[4px] bg-nuit/75" :style="{ width: `${row.width}%` }" />
              </span>
              <span class="text-right font-medium tabular-nums">{{ row.count }}</span>
            </li>
          </ul>
          <p v-else class="mt-4 text-ardoise">Aucune demande sur cette période.</p>
        </section>
      </div>
    </template>
    <p v-else-if="!error" class="text-ardoise" role="status">Chargement des statistiques…</p>
  </div>
</template>
