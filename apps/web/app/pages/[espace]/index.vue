<script setup lang="ts">
import type { AdminSlot, AnalyticsSummary } from '#shared/types/admin';
import { CalendarClock, ChevronRight, Inbox, KeyRound, Mail, Star } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Tableau de bord') });

const api = useAdminApi();
const base = useAdminBase();
const admin = useAdminStore();

const PERIODS = [7, 30, 90];
const days = ref(30);
const summary = ref<AnalyticsSummary | null>(null);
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
const canMessages = computed(() => admin.can('messages'));
const canSlots = computed(() => admin.can('slots'));
const canReviews = computed(() => admin.can('reviews'));
/** Codes de secours : seulement avec l'application d'authentification. */
const noRecoveryCodes = computed(() => admin.me?.secondFactor === 'totp' && admin.me?.recoveryCodesLeft === 0);

onMounted(async () => {
  try {
    const [slots] = await Promise.all([
      canSlots.value ? api<AdminSlot[]>('/admin/demo-slots', { query: { days: 14 } }) : [],
      canRequests.value ? loadSummary() : null,
    ]);
    const now = Date.now();
    demos.value = slots.filter((s) => s.appointment?.status === 'BOOKED' && new Date(s.endsAt).getTime() > now);
  } catch (e) {
    error.value = apiErrorMessage(e, tr('Le tableau de bord n’a pas pu être chargé.'));
  }
});
watch(days, () => canRequests.value && loadSummary());

const n = (value: number) => value.toLocaleString(boLocale());

/** Évolution par rapport à la période précédente, de même durée. */
function change(current: number, previous: number) {
  if (previous === 0) return current === 0 ? tr('Stable') : tr('Aucune avant');
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return tr('Stable');
  return `${pct > 0 ? '+' : '−'}${n(Math.abs(pct))} %`;
}

/** Durée lisible : 45 min, 5 h, 2 j. */
function duration(minutes: number) {
  if (minutes < 60) return tr('{n} min', { n: minutes });
  if (minutes < 48 * 60) return tr('{n} h', { n: Math.round(minutes / 60) });
  return tr('{n} j', { n: Math.round(minutes / 1440) });
}

/** Au-delà de 14 jours, la courbe suit la somme des 7 derniers jours : moins de dents de scie. */
function smooth(values: number[]) {
  if (values.length <= 14) return values;
  return values.slice(6).map((_, i) => values.slice(i, i + 7).reduce((a, b) => a + b, 0));
}

/** Les quatre chiffres du haut, chacun avec sa petite courbe. */
const tiles = computed(() => {
  const s = summary.value;
  if (!s) return [];
  const versus = tr('vs {n} j avant', { n: s.period.days });
  const first = s.requests.firstResponse;
  let firstNote = tr('Aucune réponse depuis le back office');
  if (first.medianMinutes !== null) {
    const before = first.previousMedianMinutes;
    const gap = before === null ? 0 : before - first.medianMinutes;
    firstNote =
      before === null || Math.abs(gap) < 1
        ? trn(first.answered, 'Sur {n} demande', 'Sur {n} demandes')
        : gap > 0
          ? tr('{d} plus vite', { d: duration(gap) })
          : tr('{d} plus lent', { d: duration(-gap) });
  }
  const closed = s.requests.won + s.requests.lost;
  let won = 0;
  return [
    {
      key: 'visites',
      label: tr('Visites'),
      value: n(s.visits.total),
      note: `${change(s.visits.total, s.previous.visits)} ${versus}`,
      curve: smooth(s.visits.byDay.map((d) => d.views)),
    },
    {
      key: 'demandes',
      label: tr('Demandes reçues'),
      value: n(s.requests.total),
      note: `${change(s.requests.total, s.previous.requests)} ${versus}`,
      curve: smooth(s.requests.byDay.map((d) => d.count)),
    },
    {
      key: 'reponse',
      label: tr('Première réponse'),
      value: first.medianMinutes === null ? '—' : duration(first.medianMinutes),
      note: firstNote,
      curve: first.trend.map((t) => t.minutes),
    },
    {
      key: 'gagnees',
      label: tr('Demandes gagnées'),
      value: s.requests.winRate === null ? '—' : `${n(s.requests.winRate)} %`,
      note: closed ? tr('{won} sur {total} clôturées', { won: s.requests.won, total: closed }) : tr('Aucune clôturée'),
      // Gagnées cumulées au fil de la période.
      curve: s.requests.byDay.map((d) => (won += d.won)),
    },
  ];
});

/** Suivi des demandes de la période, étape par étape. */
const STEPS = [
  { status: 'NEW', label: tr('Nouvelles'), color: 'bg-action', text: 'text-encre' },
  { status: 'IN_PROGRESS', label: tr('En cours'), color: 'bg-ardoise-clair', text: 'text-encre' },
  { status: 'QUOTE_SENT', label: tr('Devis envoyé'), color: 'bg-ardoise', text: 'text-surface' },
  { status: 'WON', label: tr('Gagnées'), color: 'bg-nuit', text: 'text-inverse' },
  { status: 'LOST', label: tr('Perdues'), color: 'bg-brume', text: 'text-ardoise' },
] as const;
const steps = computed(() => {
  const counts = summary.value?.requests.byStatus ?? {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return STEPS.map((step) => ({
    ...step,
    count: counts[step.status] ?? 0,
    share: total ? ((counts[step.status] ?? 0) / total) * 100 : 0,
    to: { path: `${base.value}/demandes`, query: { statut: step.status } },
  }));
});
const openCount = computed(() =>
  steps.value.filter((s) => ['NEW', 'IN_PROGRESS', 'QUOTE_SENT'].includes(s.status)).reduce((a, s) => a + s.count, 0),
);

/** Jour le plus visité de la période. */
const peak = computed(() => {
  const list = summary.value?.visits.byDay ?? [];
  const best = list.reduce<(typeof list)[number] | null>((top, d) => (d.views > (top?.views ?? 0) ? d : top), null);
  if (!best) return null;
  const day = new Intl.DateTimeFormat(boLocale(), { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(
    new Date(`${best.day}T00:00:00Z`),
  );
  return tr('pic : {n}, le {day}', { n: n(best.views), day });
});

const byService = computed(() => {
  const rows = summary.value?.requests.byService ?? [];
  const max = Math.max(1, ...rows.map((r) => r.count));
  return rows.slice(0, 5).map((r) => ({ label: r.title, count: r.count, width: (r.count / max) * 100 }));
});

/** Ce qui attend une action, selon les rubriques ouvertes. */
const todo = computed(() => {
  const next = demos.value[0];
  const items = [
    canRequests.value && {
      key: 'demandes',
      icon: Inbox,
      label: tr('Nouvelles demandes'),
      count: admin.counts.newRequests,
      detail: '',
      to: { path: `${base.value}/demandes`, query: { statut: 'NEW' } },
    },
    canMessages.value && {
      key: 'messages',
      icon: Mail,
      label: tr('Messages non lus'),
      count: admin.counts.newMessages,
      detail: '',
      to: `${base.value}/messages`,
    },
    canReviews.value && {
      key: 'avis',
      icon: Star,
      label: tr('Avis à valider'),
      count: admin.counts.pendingReviews,
      detail: '',
      to: `${base.value}/avis`,
    },
    canSlots.value && {
      key: 'demos',
      icon: CalendarClock,
      label: tr('Prochaine démo'),
      count: demos.value.length,
      detail: next ? `${formatDay(next.startsAt)}, ${formatTime(next.startsAt)}` : tr('Aucune sur 14 jours'),
      to: `${base.value}/creneaux`,
    },
  ];
  return items.filter((item) => item !== false);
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
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Tableau de bord')"
      :description="canRequests ? undefined : tr('Vos rubriques du back office.')"
      class="!mb-5"
    >
      <template v-if="canRequests" #actions>
        <div role="group" :aria-label="tr('Période')" class="flex gap-1 rounded-full bg-surface p-1">
          <button
            v-for="p in PERIODS"
            :key="p"
            type="button"
            class="h-9 rounded-full px-4 text-[0.9375rem] font-medium tabular-nums transition-colors"
            :class="days === p ? 'bg-nuit text-inverse' : 'text-ardoise hover:text-nuit'"
            :aria-pressed="days === p"
            :aria-label="tr('{n} derniers jours', { n: p })"
            @click="days = p"
          >
            {{ tr('{n} j', { n: p }) }}
          </button>
        </div>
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

    <!-- Les quatre chiffres -->
    <template v-if="canRequests">
      <dl v-if="summary" class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div v-for="t in tiles" :key="t.key" class="flex min-w-0 flex-col rounded-2xl bg-surface px-4 py-4 sm:px-5" :data-chiffre="t.key">
          <dt class="text-[0.9375rem] text-ardoise">{{ t.label }}</dt>
          <dd class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
            <span class="font-display text-[1.875rem] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums">{{ t.value }}</span>
            <AdminSparkline :values="t.curve" />
          </dd>
          <dd class="mt-0.5 text-sm text-ardoise">{{ t.note }}</dd>
        </div>
      </dl>
      <p v-else-if="!error" class="text-ardoise" role="status">{{ tr('Chargement des statistiques…') }}</p>

      <!-- Suivi des demandes : une barre, une couleur par étape -->
      <section v-if="summary" class="mt-4 rounded-2xl bg-surface px-5 py-4" aria-labelledby="titre-suivi">
        <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 id="titre-suivi" class="text-lg">
            {{ tr('Suivi des demandes') }}
            <span class="ml-2 font-sans text-sm font-normal text-ardoise">{{ trn(openCount, '{n} demande ouverte', '{n} demandes ouvertes') }}</span>
          </h2>
          <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li v-for="s in steps" :key="s.status">
              <NuxtLink :to="s.to" class="inline-flex items-center gap-2 hover:underline" :data-etape="s.status">
                <span class="size-3 rounded-[3px]" :class="[s.color, s.status === 'LOST' ? 'ring-1 ring-ardoise-clair' : '']" aria-hidden="true" />
                {{ s.label }} <strong class="font-semibold tabular-nums">{{ s.count }}</strong>
              </NuxtLink>
            </li>
          </ul>
        </div>
        <div v-if="summary.requests.total" class="mt-3 flex h-8 gap-[2px] overflow-hidden rounded-md" aria-hidden="true">
          <NuxtLink
            v-for="s in steps.filter((x) => x.count)"
            :key="s.status"
            :to="s.to"
            tabindex="-1"
            class="flex min-w-6 items-center px-2.5 text-sm font-semibold tabular-nums transition-opacity hover:opacity-85"
            :class="[s.color, s.text]"
            :style="{ flexGrow: s.share }"
            :title="`${s.label} : ${s.count}`"
          >
            {{ s.count }}
          </NuxtLink>
        </div>
        <p v-else class="mt-2 text-ardoise">{{ tr('Aucune demande sur cette période.') }}</p>
      </section>
    </template>

    <div
      v-if="(canRequests && summary) || todo.length"
      class="grid gap-4"
      :class="canRequests && summary ? 'mt-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'max-w-xl'"
    >
      <!-- Visites par jour -->
      <section v-if="canRequests && summary" class="min-w-0 rounded-2xl bg-surface px-5 py-4 lg:col-span-2 xl:col-span-1" aria-labelledby="titre-visites">
        <div class="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-visites" class="text-lg">{{ tr('Visites par jour') }}</h2>
          <p v-if="peak" class="text-sm text-ardoise">{{ peak }}</p>
        </div>
        <AdminVisitsChart :days="summary.visits.byDay" compact />
      </section>

      <!-- À traiter -->
      <section v-if="todo.length" class="min-w-0 rounded-2xl bg-surface px-5 py-4 max-lg:order-first" aria-labelledby="titre-a-traiter">
        <h2 id="titre-a-traiter" class="text-lg">{{ tr('À traiter') }}</h2>
        <ul class="mt-1 divide-y divide-trait">
          <li v-for="item in todo" :key="item.key">
            <NuxtLink :to="item.to" class="group flex items-center gap-3 py-1.5" :data-a-traiter="item.key">
              <span
                class="grid size-8 shrink-0 place-items-center rounded-lg"
                :class="item.count ? 'bg-action/15 text-nuit' : 'bg-brume text-ardoise'"
                aria-hidden="true"
              >
                <component :is="item.icon" class="size-4" :stroke-width="1.75" />
              </span>
              <span class="min-w-0 flex-1 leading-snug">
                <span class="block font-medium group-hover:underline">{{ item.label }}</span>
                <span v-if="item.detail" class="block truncate text-sm text-ardoise first-letter:uppercase">{{ item.detail }}</span>
              </span>
              <ChevronRight v-if="item.detail" class="size-4 shrink-0 text-ardoise" aria-hidden="true" />
              <span v-else class="font-display text-lg font-bold tabular-nums" :class="item.count ? '' : 'text-ardoise'">{{ item.count }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <!-- Demandes par service -->
      <section v-if="canRequests && summary" class="min-w-0 rounded-2xl bg-surface px-5 py-4" aria-labelledby="titre-service">
        <h2 id="titre-service" class="text-lg">{{ tr('Demandes par service') }}</h2>
        <ul v-if="byService.length" class="mt-3 space-y-2">
          <li v-for="row in byService" :key="row.label" class="grid grid-cols-[minmax(0,1fr)_3rem_1.75rem] items-center gap-3 text-[0.9375rem]">
            <span class="truncate" :title="row.label">{{ row.label }}</span>
            <span class="h-2 rounded-r-[4px] bg-brume" aria-hidden="true">
              <span class="block h-full rounded-r-[4px] bg-nuit/75" :style="{ width: `${row.width}%` }" />
            </span>
            <span class="text-right font-medium tabular-nums">{{ row.count }}</span>
          </li>
        </ul>
        <p v-else class="mt-3 text-ardoise">{{ tr('Aucune demande sur cette période.') }}</p>
      </section>
    </div>

    <!-- Aucune rubrique de suivi -->
    <section v-if="!canRequests && !todo.length" aria-labelledby="titre-rubriques" class="rounded-2xl bg-surface p-6">
      <h2 id="titre-rubriques" class="text-xl">{{ admin.me?.name ? tr('Bienvenue, {name}', { name: admin.me.name }) : tr('Bienvenue') }}</h2>
      <p class="mt-1 text-ardoise">{{ tr('Voici les rubriques que le propriétaire vous a ouvertes.') }}</p>
      <ul v-if="shortcuts.length" class="mt-5 flex flex-wrap gap-3">
        <li v-for="s in shortcuts" :key="s.to">
          <AppButton variant="contour" :to="s.to">{{ s.label }}</AppButton>
        </li>
      </ul>
      <p v-else class="mt-4 font-medium">{{ tr('Aucune rubrique pour l’instant. Demandez l’accès au propriétaire du back office.') }}</p>
    </section>
  </div>
</template>
