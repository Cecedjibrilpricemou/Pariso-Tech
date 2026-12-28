<script setup lang="ts">
import type { AdminRequestSummary, AdminSlot, AnalyticsSummary, Page } from '#shared/types/admin';
import { ArrowDownRight, ArrowUpRight, CalendarClock, Inbox, KeyRound, Minus, Star } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Tableau de bord') });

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
    error.value = apiErrorMessage(e, tr('Les statistiques n’ont pas pu être chargées.'));
  }
}

/** Le tableau de bord ne montre que les rubriques cochées par le propriétaire. */
const canRequests = computed(() => admin.can('requests'));
const canSlots = computed(() => admin.can('slots'));
const canReviews = computed(() => admin.can('reviews'));
/** Codes de secours : seulement avec l'application d'authentification. */
const noRecoveryCodes = computed(() => admin.me?.secondFactor === 'totp' && admin.me?.recoveryCodesLeft === 0);

onMounted(async () => {
  try {
    const [requests, slots] = await Promise.all([
      canRequests.value
        ? api<Page<AdminRequestSummary>>('/admin/requests', { query: { status: 'NEW', limit: 6 } })
        : null,
      canSlots.value ? api<AdminSlot[]>('/admin/demo-slots', { query: { days: 14 } }) : [],
      canRequests.value ? loadSummary() : null,
    ]);
    latest.value = requests?.items ?? [];
    const now = Date.now();
    demos.value = slots.filter(
      (s) => s.appointment?.status === 'BOOKED' && new Date(s.endsAt).getTime() > now,
    );
  } catch (e) {
    error.value = apiErrorMessage(e, tr('Le tableau de bord n’a pas pu être chargé.'));
  }
});
watch(days, () => canRequests.value && loadSummary());

/** Raccourcis « À faire » : ce qui attend une action, en un coup d'œil. */
const todo = computed(() => {
  const next = demos.value[0];
  const tiles = [
    {
      key: 'requests',
      icon: Inbox,
      count: admin.counts.newRequests,
      label: admin.counts.newRequests > 1 ? tr('nouvelles demandes') : tr('nouvelle demande'),
      empty: tr('Aucune nouvelle demande'),
      action: tr('Répondre'),
      to: { path: `${base.value}/demandes`, query: { statut: 'NEW' } },
    },
    {
      key: 'reviews',
      icon: Star,
      count: admin.counts.pendingReviews,
      label: tr('avis à valider'),
      empty: tr('Aucun avis à valider'),
      action: tr('Valider'),
      to: `${base.value}/avis`,
    },
    {
      key: 'demo',
      icon: CalendarClock,
      count: demos.value.length,
      label: demos.value.length > 1 ? tr('démos réservées') : tr('démo réservée'),
      empty: tr('Aucune démo réservée'),
      detail: next ? tr('Prochaine : {day}, {time}', { day: formatDay(next.startsAt), time: formatTime(next.startsAt) }) : tr('Dans les 14 prochains jours'),
      action: tr('Voir les créneaux'),
      to: `${base.value}/creneaux`,
    },
  ];
  const allowed = { requests: canRequests.value, reviews: canReviews.value, demo: canSlots.value };
  return tiles.filter((tile) => allowed[tile.key as keyof typeof allowed]);
});

/** Sans rubrique de suivi : raccourcis vers les rubriques ouvertes. */
const shortcuts = computed(() =>
  [
    { needs: 'home', label: tr('Page d’accueil'), to: `${base.value}/accueil` },
    { needs: 'content', label: tr('Contenus'), to: `${base.value}/contenus` },
    { needs: 'posts', label: tr('Actualités'), to: `${base.value}/contenus/actualites` },
    { needs: 'jobs', label: tr('Offres d’emploi'), to: `${base.value}/contenus/offres` },
    { needs: 'media', label: tr('Images'), to: `${base.value}/images` },
    { needs: 'settings', label: tr('Paramètres'), to: `${base.value}/parametres` },
  ].filter((s) => admin.can(s.needs as Permission)),
);

/** Évolution par rapport à la période précédente, de même durée. */
function trend(current: number, previous: number) {
  const days = summary.value?.period.days ?? 0;
  const versus = tr('par rapport aux {n} jours précédents', { n: days });
  if (previous === 0) {
    return current === 0
      ? { icon: Minus, text: tr('Stable {versus}', { versus }) }
      : { icon: ArrowUpRight, text: tr('Aucune sur les {n} jours précédents', { n: days }) };
  }
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return { icon: Minus, text: tr('Stable {versus}', { versus }) };
  return {
    icon: change > 0 ? ArrowUpRight : ArrowDownRight,
    text: `${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString(boLocale())} % ${versus}`,
  };
}

const figures = computed(() => {
  const s = summary.value;
  if (!s) return [];
  const percent = (v: number | null) => (v === null ? '–' : `${v.toLocaleString(boLocale())} %`);
  return [
    { label: tr('Visites'), value: s.visits.total.toLocaleString(boLocale()), trend: trend(s.visits.total, s.previous.visits) },
    {
      label: tr('Demandes reçues'),
      value: s.requests.total.toLocaleString(boLocale()),
      trend: trend(s.requests.total, s.previous.requests),
    },
    { label: tr('Demandes pour 100 visites'), value: percent(s.requests.conversionRate) },
    {
      label: tr('Demandes gagnées'),
      value: percent(s.requests.winRate),
      hint: s.requests.won + s.requests.lost ? tr('{won} sur {total} clôturées', { won: s.requests.won, total: s.requests.won + s.requests.lost }) : tr('Aucune clôturée'),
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
    <AdminPageHeader
      :title="tr('Tableau de bord')"
      :description="canRequests ? tr('Ce qui attend une réponse, et l’activité du site.') : tr('Vos rubriques du back office.')"
    >
      <template v-if="canRequests" #actions>
        <label for="periode" class="text-[0.9375rem] text-ardoise">{{ tr('Période') }}</label>
        <select id="periode" v-model="days" class="champ w-auto min-w-40">
          <option v-for="p in PERIODS" :key="p" :value="p">{{ tr('{n} derniers jours', { n: p }) }}</option>
        </select>
      </template>
    </AdminPageHeader>

    <p v-if="error" role="alert" class="mb-6 rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>

    <!-- Plus de code de secours : risque de perdre l'accès avec le téléphone -->
    <NuxtLink
      v-if="noRecoveryCodes"
      :to="`${base}/compte`"
      class="mb-6 flex items-start gap-3 rounded-2xl border border-erreur/40 bg-surface p-5 hover:bg-surface/70"
    >
      <KeyRound class="mt-0.5 size-5 shrink-0 text-erreur" :stroke-width="1.75" aria-hidden="true" />
      <span>
        <span class="block font-medium">{{ tr('Vous n’avez aucun code de secours') }}</span>
        <span class="block text-[0.9375rem] text-ardoise">
          {{ tr('Sans eux, perdre votre téléphone bloque votre accès. Créez-les depuis Mon profil.') }}
        </span>
      </span>
    </NuxtLink>

    <!-- À faire -->
    <section v-if="todo.length" aria-labelledby="titre-a-faire" class="mb-6">
      <h2 id="titre-a-faire" class="sr-only">{{ tr('À faire') }}</h2>
      <ul class="grid gap-4" :class="todo.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'">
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

    <section v-else aria-labelledby="titre-rubriques" class="rounded-2xl bg-surface p-6">
      <h2 id="titre-rubriques" class="text-xl">{{ admin.me?.name ? tr('Bienvenue, {name}', { name: admin.me.name }) : tr('Bienvenue') }}</h2>
      <p class="mt-1 text-ardoise">{{ tr('Voici les rubriques que le propriétaire vous a ouvertes.') }}</p>
      <ul v-if="shortcuts.length" class="mt-5 flex flex-wrap gap-3">
        <li v-for="s in shortcuts" :key="s.to">
          <AppButton variant="contour" :to="s.to">{{ s.label }}</AppButton>
        </li>
      </ul>
      <p v-else class="mt-4 font-medium">{{ tr('Aucune rubrique pour l’instant. Demandez l’accès au propriétaire du back office.') }}</p>
    </section>

    <!-- À traiter -->
    <div v-if="canRequests || canSlots" class="grid gap-6" :class="canRequests && canSlots ? 'xl:grid-cols-2' : ''">
      <section v-if="canRequests" class="min-w-0 rounded-2xl bg-surface p-6" aria-labelledby="titre-nouvelles">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="titre-nouvelles" class="text-xl">{{ tr('Nouvelles demandes') }}</h2>
          <NuxtLink :to="`${base}/demandes`" class="text-[0.9375rem] font-medium underline underline-offset-4">
            {{ tr('Toutes les demandes') }}
          </NuxtLink>
        </div>
        <ul v-if="latest.length" class="mt-4 divide-y divide-trait">
          <li v-for="r in latest" :key="r.id">
            <NuxtLink :to="`${base}/demandes/${r.id}`" class="group flex items-center justify-between gap-4 py-3">
              <span class="min-w-0">
                <span class="block truncate font-medium group-hover:underline">
                  {{ r.fullName }}<template v-if="r.companyName">, {{ r.companyName }}</template>
                </span>
                <span class="block text-sm text-ardoise">{{ TYPE_LABELS[r.type] }}{{ tr(', réponse {channel}', { channel: CHANNEL_PHRASES[r.channel] }) }}</span>
              </span>
              <time :datetime="r.createdAt" class="shrink-0 text-sm text-ardoise">{{ formatAgo(r.createdAt) }}</time>
            </NuxtLink>
          </li>
        </ul>
        <p v-else class="mt-4 text-ardoise">{{ tr('Aucune nouvelle demande. Tout est à jour.') }}</p>
      </section>

      <section v-if="canSlots" class="min-w-0 rounded-2xl bg-surface p-6" aria-labelledby="titre-demos">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="titre-demos" class="text-xl">{{ tr('Prochaines démos') }}</h2>
          <NuxtLink :to="`${base}/creneaux`" class="text-[0.9375rem] font-medium underline underline-offset-4">
            {{ tr('Créneaux') }}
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
        <p v-else class="mt-4 text-ardoise">{{ tr('Aucune démo réservée dans les 14 prochains jours.') }}</p>
      </section>
    </div>

    <!-- Activité (chiffres des demandes) -->
    <template v-if="canRequests">
    <h2 class="mt-12 mb-4 text-2xl">{{ tr('Activité sur {n} jours', { n: days }) }}</h2>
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
          <h3 id="titre-visites" class="mb-8 text-lg">{{ tr('Visites par jour') }}</h3>
          <AdminVisitsChart :days="summary.visits.byDay" />
        </section>
        <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-pages">
          <h3 id="titre-pages" class="text-lg">{{ tr('Pages les plus vues') }}</h3>
          <ol v-if="summary.visits.topPages.length" class="mt-4 space-y-2.5">
            <li v-for="p in summary.visits.topPages" :key="p.path" class="flex justify-between gap-4 text-[0.9375rem]">
              <span class="min-w-0 truncate" :title="p.path">{{ p.path }}</span>
              <span class="shrink-0 font-medium tabular-nums">{{ p.views.toLocaleString(boLocale()) }}</span>
            </li>
          </ol>
          <p v-else class="mt-4 text-ardoise">{{ tr('Pas encore de visite sur cette période.') }}</p>
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section v-for="block in [
          { id: 'type', title: tr('Demandes par type'), rows: byType },
          { id: 'service', title: tr('Demandes par service'), rows: byService },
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
          <p v-else class="mt-4 text-ardoise">{{ tr('Aucune demande sur cette période.') }}</p>
        </section>
      </div>
    </template>
    <p v-else-if="!error" class="text-ardoise" role="status">{{ tr('Chargement des statistiques…') }}</p>
    </template>
  </div>
</template>
