<script setup lang="ts">
import type { AdminRequestSummary, AdminSlot, AnalyticsSummary, Page } from '#shared/types/admin';
import { ArrowDownRight, ArrowUpRight, CalendarClock, Inbox, Minus, Star } from '@lucide/vue';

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

/** Raccourcis « À faire » : ce qui attend une action, en un coup d'œil. */
const todo = computed(() => {
  const next = demos.value[0];
  return [
    {
      key: 'requests',
      icon: Inbox,
      count: admin.counts.newRequests,
      label: admin.counts.newRequests > 1 ? 'nouvelles demandes' : 'nouvelle demande',
      empty: 'Aucune nouvelle demande',
      action: 'Répondre',
      to: { path: `${base.value}/demandes`, query: { statut: 'NEW' } },
    },
    {
      key: 'reviews',
      icon: Star,
      count: admin.counts.pendingReviews,
      label: 'avis à valider',
      empty: 'Aucun avis à valider',
      action: 'Valider',
      to: `${base.value}/avis`,
    },
    {
      key: 'demo',
      icon: CalendarClock,
      count: demos.value.length,
      label: demos.value.length > 1 ? 'démos réservées' : 'démo réservée',
      empty: 'Aucune démo réservée',
      detail: next ? `Prochaine : ${formatDay(next.startsAt)}, ${formatTime(next.startsAt)}` : 'Dans les 14 prochains jours',
      action: 'Voir les créneaux',
      to: `${base.value}/creneaux`,
    },
  ];
});

/** Évolution par rapport à la période précédente, de même durée. */
function trend(current: number, previous: number) {
  const days = summary.value?.period.days ?? 0;
  const versus = `par rapport aux ${days} jours précédents`;
  if (previous === 0) {
    return current === 0
      ? { icon: Minus, text: `Stable ${versus}` }
      : { icon: ArrowUpRight, text: `Aucune sur les ${days} jours précédents` };
  }
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return { icon: Minus, text: `Stable ${versus}` };
  return {
    icon: change > 0 ? ArrowUpRight : ArrowDownRight,
    text: `${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString('fr-FR')} % ${versus}`,
  };
}

const figures = computed(() => {
  const s = summary.value;
  if (!s) return [];
  const percent = (v: number | null) => (v === null ? '–' : `${v.toLocaleString('fr-FR')} %`);
  return [
    { label: 'Visites', value: s.visits.total.toLocaleString('fr-FR'), trend: trend(s.visits.total, s.previous.visits) },
    {
      label: 'Demandes reçues',
      value: s.requests.total.toLocaleString('fr-FR'),
      trend: trend(s.requests.total, s.previous.requests),
    },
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

    <p v-if="error" role="alert" class="mb-6 rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>

    <!-- À faire -->
    <section aria-labelledby="titre-a-faire" class="mb-6">
      <h2 id="titre-a-faire" class="sr-only">À faire</h2>
      <ul class="grid gap-4 md:grid-cols-3">
        <li v-for="item in todo" :key="item.key">
          <NuxtLink
            :to="item.to"
            class="group flex h-full items-start gap-4 rounded-2xl bg-surface p-5 transition-colors duration-150 hover:bg-surface/70"
          >
            <span
              class="grid size-11 shrink-0 place-items-center rounded-xl"
              :class="item.count ? 'bg-action text-encre' : 'bg-brume text-ardoise'"
              aria-hidden="true"
            >
              <component :is="item.icon" class="size-5" :stroke-width="1.75" />
            </span>
            <span class="min-w-0">
              <span v-if="item.count" class="block">
                <span class="font-display text-3xl font-bold tabular-nums">{{ item.count }}</span>
                <span class="ml-1.5 font-medium">{{ item.label }}</span>
              </span>
              <span v-else class="block pt-2 font-medium text-ardoise">{{ item.empty }}</span>
              <span v-if="item.detail && item.count" class="mt-0.5 block text-sm text-ardoise first-letter:uppercase">
                {{ item.detail }}
              </span>
              <span
                v-if="item.count"
                class="mt-2 inline-block text-[0.9375rem] font-semibold underline underline-offset-4"
              >
                {{ item.action }}
              </span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <!-- À traiter -->
    <div class="grid gap-6 xl:grid-cols-2">
      <section class="min-w-0 rounded-2xl bg-surface p-6" aria-labelledby="titre-nouvelles">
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

      <section class="min-w-0 rounded-2xl bg-surface p-6" aria-labelledby="titre-demos">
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
        <div v-for="f in figures" :key="f.label" class="bg-surface p-6">
          <dt class="text-[0.9375rem] text-ardoise">{{ f.label }}</dt>
          <dd class="mt-2 font-display text-4xl font-bold tracking-tight">{{ f.value }}</dd>
          <dd v-if="f.hint" class="mt-1 text-sm text-ardoise">{{ f.hint }}</dd>
          <dd v-if="f.trend" class="mt-2 flex items-start gap-1.5 text-sm text-ardoise">
            <component :is="f.trend.icon" class="mt-px size-4 shrink-0 text-nuit" aria-hidden="true" />
            {{ f.trend.text }}
          </dd>
        </div>
      </dl>

      <div class="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-visites">
          <h3 id="titre-visites" class="mb-8 text-lg">Visites par jour</h3>
          <AdminVisitsChart :days="summary.visits.byDay" />
        </section>
        <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-pages">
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
        ]" :key="block.id" class="rounded-2xl bg-surface p-6" :aria-labelledby="`titre-${block.id}`">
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
