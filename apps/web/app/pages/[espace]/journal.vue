<script setup lang="ts">
import type { AdminAccount, AuditLogEntry } from '#shared/types/admin';
import { ScrollText } from '@lucide/vue';

/** Journal d'activité : qui a fait quoi dans le back office. Réservé au propriétaire. */
definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Journal d’activité') });

const api = useAdminApi();
const toast = useToast();

const LIMIT = 30;
const items = ref<AuditLogEntry[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(true);
const accounts = ref<AdminAccount[]>([]);
const adminId = ref('');

async function load(more = false) {
  loading.value = true;
  try {
    const next = more ? page.value + 1 : 1;
    const result = await api<{ items: AuditLogEntry[]; total: number }>('/admin/audit-logs', {
      query: { page: next, limit: LIMIT, adminId: adminId.value || undefined },
    });
    items.value = more ? [...items.value, ...result.items] : result.items;
    total.value = result.total;
    page.value = next;
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('Le journal n’a pas pu être chargé.')));
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await load();
  accounts.value = await api<AdminAccount[]>('/admin/accounts').catch(() => []);
});
watch(adminId, () => load());

/** Les lignes regroupées par jour, du plus récent au plus ancien. */
const days = computed(() => {
  const groups: { day: string; rows: AuditLogEntry[] }[] = [];
  for (const row of items.value) {
    const day = formatDay(row.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.rows.push(row);
    else groups.push({ day, rows: [row] });
  }
  return groups;
});
const who = (row: AuditLogEntry) => row.admin?.name?.trim() || row.admin?.email || tr('Quelqu’un');
</script>

<template>
  <div>
    <AdminPageHeader :title="tr('Journal d’activité')" :description="tr('Qui a fait quoi dans le back office, et quand. Visible par vous seul.')">
      <template #actions>
        <label for="journal-admin" class="text-[0.9375rem] text-ardoise">{{ tr('Administrateur') }}</label>
        <select id="journal-admin" v-model="adminId" class="champ w-auto min-w-48">
          <option value="">{{ tr('Tout le monde') }}</option>
          <option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.name?.trim() || a.email }}</option>
        </select>
      </template>
    </AdminPageHeader>

    <p v-if="loading && !items.length" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>
    <div v-else-if="!items.length" class="rounded-2xl bg-surface">
      <AdminEmptyState :icon="ScrollText" :title="tr('Rien pour l’instant')" :text="tr('Les actions faites dans le back office s’afficheront ici.')" />
    </div>
    <div v-else class="space-y-6">
      <section v-for="group in days" :key="group.day" class="rounded-2xl bg-surface p-5 sm:p-6">
        <h2 class="text-lg first-letter:uppercase">{{ group.day }}</h2>
        <ul class="mt-3 divide-y divide-trait">
          <li v-for="row in group.rows" :key="row.id" class="flex items-start gap-4 py-3">
            <time :datetime="row.createdAt" class="w-12 shrink-0 pt-0.5 text-sm text-ardoise tabular-nums">
              {{ formatTime(row.createdAt) }}
            </time>
            <p class="min-w-0 flex-1">
              <span class="font-semibold">{{ who(row) }}</span>
              {{ auditLabel(row.action) }}
              <span v-if="auditDetail(row.details)" class="text-ardoise">({{ auditDetail(row.details) }})</span>
            </p>
          </li>
        </ul>
      </section>

      <div class="flex flex-wrap items-center gap-4">
        <AppButton v-if="items.length < total" variant="contour" :disabled="loading" @click="load(true)">
          {{ loading ? tr('Chargement…') : tr('Voir plus') }}
        </AppButton>
        <p class="text-[0.9375rem] text-ardoise">{{ tr('{shown} sur {total} actions', { shown: items.length, total }) }}</p>
      </div>
    </div>
  </div>
</template>
