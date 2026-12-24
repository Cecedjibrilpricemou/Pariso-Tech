<script setup lang="ts">
import type { ContentItem } from '#shared/types/admin';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Contenus') });

const api = useAdminApi();
const base = useAdminBase();
const admin = useAdminStore();

const sections = PAGE_CONTENT_SEGMENTS.map((segment) => collectionFor(segment)!);
const counts = ref<Record<string, { total: number; shown: number } | null>>({});

onMounted(() => {
  for (const c of sections) {
    api<ContentItem[]>(`/admin/${c.endpoint}`)
      .then((items) => {
        counts.value[c.segment] = { total: items.length, shown: items.filter((i) => isShown(c, i)).length };
      })
      .catch(() => {
        counts.value[c.segment] = null;
      });
  }
});

function countLabel(segment: string) {
  const count = counts.value[segment];
  if (count === undefined) return '…';
  if (count === null) return tr('Nombre indisponible');
  if (!count.total) return tr('Vide : le bloc n’apparaît pas sur le site');
  const hidden = count.total - count.shown;
  return trn(count.shown, '{n} affiché', '{n} affichés') + (hidden ? trn(hidden, ', {n} masqué', ', {n} masqués') : '');
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Contenus')"
      :description="tr('Ce qui s’affiche sur l’accueil et les pages du site. L’ordre et l’affichage des blocs se règlent dans Page d’accueil.')"
    >
      <template v-if="admin.can('home')" #actions>
        <AppButton variant="contour" :to="`${base}/accueil`">{{ tr('Régler la page d’accueil') }}</AppButton>
      </template>
    </AdminPageHeader>

    <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <li v-for="c in sections" :key="c.segment">
        <NuxtLink
          :to="`${base}/contenus/${c.segment}`"
          class="flex h-full flex-col rounded-2xl border border-transparent bg-surface p-6 transition-colors duration-150 hover:border-nuit"
        >
          <span class="font-display text-lg font-semibold">{{ c.title }}</span>
          <span class="mt-1 flex-1 text-[0.9375rem] text-ardoise">{{ c.where }}</span>
          <span class="mt-4 flex items-center gap-2 text-[0.9375rem] font-medium">
            <!-- Rubrique vide : repérée d'un coup d'œil, le bloc manque sur le site. -->
            <span v-if="counts[c.segment]?.total === 0" class="size-2.5 shrink-0 rounded-full bg-action" aria-hidden="true" />
            {{ countLabel(c.segment) }}
          </span>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
