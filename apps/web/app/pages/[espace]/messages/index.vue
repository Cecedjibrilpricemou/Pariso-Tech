<script setup lang="ts">
import type { AdminMessage, MessageStatus, Page } from '#shared/types/admin';
import { Mail, MessagesSquare, Search, SearchX } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Messages') });

const api = useAdminApi();
const base = useAdminBase();
const route = useRoute();
const router = useRouter();

const LIMIT = 25;
const one = (v: unknown) => (typeof v === 'string' ? v : '');

// Filtres gardés dans l'adresse : le bouton « retour » les retrouve.
const q = ref(one(route.query.q));
const status = computed(() => one(route.query.statut) as MessageStatus | '');
const page = computed(() => Math.max(1, Number(route.query.page) || 1));

function setQuery(patch: Record<string, string | undefined>) {
  const query = { ...route.query, ...patch };
  if (!('page' in patch)) delete query.page;
  for (const key of Object.keys(query)) if (!query[key]) delete query[key];
  router.replace({ query });
}

let timer: ReturnType<typeof setTimeout> | undefined;
watch(q, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => setQuery({ q: value.trim() || undefined }), 300);
});

const result = ref<(Page<AdminMessage> & { unread: number }) | null>(null);
const pending = ref(false);
const error = ref('');

async function load() {
  pending.value = true;
  error.value = '';
  try {
    result.value = await api<Page<AdminMessage> & { unread: number }>('/admin/messages', {
      query: {
        q: one(route.query.q) || undefined,
        status: status.value || undefined,
        page: page.value,
        limit: LIMIT,
      },
    });
  } catch (e) {
    error.value = apiErrorMessage(e, tr('Les messages n’ont pas pu être chargés.'));
  } finally {
    pending.value = false;
  }
}
onMounted(load);
watch(() => route.query, load);

/** Onglets : sans filtre, tout sauf les archivés. */
const TABS = computed(() => [
  { value: '', label: tr('À traiter') },
  ...MESSAGE_STATUSES.map((s) => ({ value: s, label: MESSAGE_STATUS_LABELS[s] })),
]);

const pages = computed(() => (result.value ? Math.max(1, Math.ceil(result.value.total / LIMIT)) : 1));
const filtered = computed(() => Boolean(route.query.q || status.value));
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Messages')"
      :description="tr('Messages reçus par le formulaire « Écrivez-nous » de l’accueil. Répondez par e-mail depuis chaque message.')"
    />

    <div class="mb-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div class="relative">
        <label for="recherche" class="sr-only">{{ tr('Rechercher') }}</label>
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ardoise" aria-hidden="true" />
        <input
          id="recherche"
          v-model="q"
          type="search"
          :placeholder="tr('Nom, e-mail, téléphone ou texte du message')"
          class="champ pl-11"
        />
      </div>
      <nav :aria-label="tr('Statut')" class="flex flex-wrap gap-2">
        <button
          v-for="tab in TABS"
          :key="tab.value"
          type="button"
          class="h-10 rounded-full px-4 text-[0.9375rem] font-medium"
          :class="status === tab.value ? 'bg-nuit text-inverse' : 'bg-surface hover:bg-brume'"
          :aria-current="status === tab.value ? 'true' : undefined"
          @click="setQuery({ statut: tab.value || undefined })"
        >
          {{ tab.label }}
          <span v-if="tab.value === 'NEW' && result?.unread" class="ml-1">({{ result.unread }})</span>
        </button>
      </nav>
    </div>

    <p v-if="error" role="alert" class="mb-4 rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>

    <div class="overflow-hidden rounded-2xl bg-surface" :aria-busy="pending">
      <p class="border-b border-trait px-5 py-3 text-[0.9375rem] text-ardoise" role="status">
        <template v-if="result">
          {{ filtered ? trn(result.total, '{n} message trouvé', '{n} messages trouvés') : trn(result.total, '{n} message', '{n} messages') }}
        </template>
        <template v-else>{{ tr('Chargement…') }}</template>
      </p>

      <ul v-if="result?.items.length" class="divide-y divide-trait">
        <li v-for="m in result.items" :key="m.id">
          <NuxtLink
            :to="`${base}/messages/${m.id}`"
            class="group grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-brume/60 md:grid-cols-[minmax(0,1.6fr)_8rem_7rem_8.5rem] md:items-center"
          >
            <span class="min-w-0">
              <span class="block truncate group-hover:underline" :class="m.status === 'NEW' ? 'font-semibold' : 'font-medium'">
                {{ m.fullName }}
              </span>
              <span class="mt-0.5 block truncate text-sm text-ardoise">{{ m.message }}</span>
              <span v-if="m._count?.replies" class="mt-0.5 inline-flex items-center gap-1 text-sm text-ardoise">
                <MessagesSquare class="size-4" aria-hidden="true" />{{ trn(m._count.replies, '{n} échange', '{n} échanges') }}
              </span>
            </span>
            <span class="text-[0.9375rem]">{{ MESSAGE_SUBJECT_LABELS[m.subject] }}</span>
            <span><AdminMessageBadge :status="m.status" /></span>
            <time :datetime="m.createdAt" class="text-sm text-ardoise md:text-right" :title="formatDateTime(m.createdAt)">
              {{ formatAgo(m.createdAt) }}
            </time>
          </NuxtLink>
        </li>
      </ul>
      <AdminEmptyState
        v-else-if="result"
        :icon="filtered ? SearchX : Mail"
        :title="filtered ? tr('Aucun message ne correspond.') : tr('Aucun message à traiter.')"
        :text="filtered ? tr('Modifiez la recherche ou le statut.') : tr('Les messages envoyés depuis l’accueil apparaîtront ici.')"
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
