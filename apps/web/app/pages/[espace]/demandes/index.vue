<script setup lang="ts">
import type { AdminRequestSummary, Page } from '#shared/types/admin';
import { CalendarCheck, Inbox, MessageSquareText, Reply, Search, SearchX } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Demandes') });

const api = useAdminApi();
const base = useAdminBase();
const route = useRoute();
const router = useRouter();

const LIMIT = 25;
const one = (v: unknown) => (typeof v === 'string' ? v : '');

// Filtres gardés dans l'adresse : le bouton « retour » les retrouve.
const q = ref(one(route.query.q));
const status = computed(() => one(route.query.statut));
const type = computed(() => one(route.query.type));
const page = computed(() => Math.max(1, Number(route.query.page) || 1));

function setQuery(patch: Record<string, string | undefined>) {
  const query = { ...route.query, ...patch };
  if (!('page' in patch)) delete query.page;
  for (const key of Object.keys(query)) if (!query[key]) delete query[key];
  router.replace({ query });
}

// Recherche lancée depuis le menu (adresse ?q=…) alors que la page est ouverte.
watch(
  () => route.query.q,
  (value) => {
    if (one(value) !== q.value.trim()) q.value = one(value);
  },
);

let timer: ReturnType<typeof setTimeout> | undefined;
watch(q, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => setQuery({ q: value.trim() || undefined }), 300);
});

const result = ref<Page<AdminRequestSummary> | null>(null);
const pending = ref(false);
const error = ref('');

async function load() {
  pending.value = true;
  error.value = '';
  try {
    result.value = await api<Page<AdminRequestSummary>>('/admin/requests', {
      query: {
        q: one(route.query.q) || undefined,
        status: status.value || undefined,
        type: type.value || undefined,
        page: page.value,
        limit: LIMIT,
      },
    });
  } catch (e) {
    error.value = apiErrorMessage(e, tr('Les demandes n’ont pas pu être chargées.'));
  } finally {
    pending.value = false;
  }
}
onMounted(load);
watch(() => route.query, load);

const pages = computed(() => (result.value ? Math.max(1, Math.ceil(result.value.total / LIMIT)) : 1));
const filtered = computed(() => Boolean(route.query.q || status.value || type.value));
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Demandes')"
      :description="tr('Démonstrations, devis, partenariats, support et candidatures reçus par le formulaire du site.')"
    />

    <div class="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
      <div class="relative">
        <label for="recherche" class="sr-only">{{ tr('Rechercher') }}</label>
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ardoise" aria-hidden="true" />
        <input
          id="recherche"
          v-model="q"
          type="search"
          :placeholder="tr('Nom, entreprise, e-mail, téléphone ou référence')"
          class="champ pl-11"
        />
      </div>
      <div>
        <label for="filtre-statut" class="sr-only">{{ tr('Statut') }}</label>
        <select
          id="filtre-statut"
          class="champ"
          :value="status"
          @change="setQuery({ statut: ($event.target as HTMLSelectElement).value || undefined })"
        >
          <option value="">{{ tr('Tous les statuts') }}</option>
          <option v-for="s in REQUEST_STATUSES" :key="s" :value="s">{{ STATUS_LABELS[s] }}</option>
        </select>
      </div>
      <div>
        <label for="filtre-type" class="sr-only">{{ tr('Type') }}</label>
        <select
          id="filtre-type"
          class="champ"
          :value="type"
          @change="setQuery({ type: ($event.target as HTMLSelectElement).value || undefined })"
        >
          <option value="">{{ tr('Tous les types') }}</option>
          <option v-for="(label, key) in TYPE_LABELS" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>
    </div>

    <p v-if="error" role="alert" class="mb-4 rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>

    <div class="overflow-hidden rounded-2xl bg-surface" :aria-busy="pending">
      <p class="border-b border-trait px-5 py-3 text-[0.9375rem] text-ardoise" role="status">
        <template v-if="result">
          {{ filtered ? trn(result.total, '{n} demande trouvée', '{n} demandes trouvées') : trn(result.total, '{n} demande', '{n} demandes') }}
        </template>
        <template v-else>{{ tr('Chargement…') }}</template>
      </p>

      <ul v-if="result?.items.length" class="divide-y divide-trait">
        <li v-for="r in result.items" :key="r.id">
          <NuxtLink
            :to="`${base}/demandes/${r.id}`"
            class="group grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-brume/60 md:grid-cols-[minmax(0,1.6fr)_8rem_9rem_8.5rem] md:items-center"
          >
            <span class="min-w-0">
              <span class="block truncate font-medium group-hover:underline">
                {{ r.fullName }}<template v-if="r.companyName">, {{ r.companyName }}</template>
              </span>
              <span class="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ardoise">
                <span>{{ tr('Réf. {ref}', { ref: r.reference }) }}</span>
                <span v-if="r.product">{{ r.product.name }}</span>
                <span v-else-if="r.service">{{ r.service.title?.fr }}</span>
                <span v-if="r.appointment" class="inline-flex items-center gap-1">
                  <CalendarCheck class="size-4" aria-hidden="true" />{{ formatDateTime(r.appointment.slot.startsAt) }}
                </span>
                <span v-if="r.unreadReply" class="inline-flex items-center gap-1 font-medium text-nuit">
                  <Reply class="size-4" aria-hidden="true" />{{ tr('Nouvelle réponse') }}
                </span>
                <span v-if="r._count.notes" class="inline-flex items-center gap-1">
                  <MessageSquareText class="size-4" aria-hidden="true" />{{ trn(r._count.notes, '{n} note', '{n} notes') }}
                </span>
              </span>
            </span>
            <span class="text-[0.9375rem]">{{ TYPE_LABELS[r.type] }}</span>
            <span><AdminStatusBadge :status="r.status" /></span>
            <time :datetime="r.createdAt" class="text-sm text-ardoise md:text-right" :title="formatDateTime(r.createdAt)">
              {{ formatAgo(r.createdAt) }}
            </time>
          </NuxtLink>
        </li>
      </ul>
      <AdminEmptyState
        v-else-if="result"
        :icon="filtered ? SearchX : Inbox"
        :title="filtered ? tr('Aucune demande ne correspond.') : tr('Aucune demande pour le moment.')"
        :text="filtered ? tr('Modifiez la recherche ou les filtres.') : tr('Les demandes envoyées depuis le site apparaîtront ici.')"
      />
    </div>

    <nav v-if="pages > 1" class="mt-5 flex items-center justify-between gap-4" :aria-label="tr('Pages')">
      <AppButton variant="contour" :disabled="page <= 1" class="disabled:opacity-40" @click="setQuery({ page: String(page - 1) })">
        {{ tr('Précédentes') }}
      </AppButton>
      <span class="text-[0.9375rem] text-ardoise">{{ tr('Page {page} sur {pages}', { page, pages }) }}</span>
      <AppButton variant="contour" :disabled="page >= pages" class="disabled:opacity-40" @click="setQuery({ page: String(page + 1) })">
        {{ tr('Suivantes') }}
      </AppButton>
    </nav>
  </div>
</template>
