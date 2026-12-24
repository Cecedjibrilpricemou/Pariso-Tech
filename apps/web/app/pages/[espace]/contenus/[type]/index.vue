<script setup lang="ts">
import type { ContentItem } from '#shared/types/admin';
import { ArrowDown, ArrowUp, BriefcaseBusiness, ExternalLink, ImageIcon, LayoutGrid, Newspaper } from '@lucide/vue';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const api = useAdminApi();
const toast = useToast();
const base = useAdminBase();

const collection = computed(() => collectionFor(route.params.type));
/** Icône de la rubrique vide, comme dans le menu. */
const emptyIcon = computed(() =>
  collection.value?.segment === 'actualites' ? Newspaper : collection.value?.segment === 'offres' ? BriefcaseBusiness : LayoutGrid,
);
useHead({ title: () => collection.value?.title ?? tr('Rubrique introuvable') });

const items = ref<ContentItem[]>([]);
const loaded = ref(false);
const confirmDelete = ref<string | null>(null);
const busy = ref(false);
/** Chargement en échec : pas de liste vide trompeuse. */
const loadFailed = ref(false);

async function load() {
  if (!collection.value) return;
  try {
    items.value = await api<ContentItem[]>(`/admin/${collection.value.endpoint}`);
    loadFailed.value = false;
  } catch (e) {
    loadFailed.value = true;
    toast.error(apiErrorMessage(e, tr('La liste n’a pas pu être chargée.')));
  } finally {
    loaded.value = true;
  }
}
onMounted(load);

/** Retour du formulaire après une suppression (?supprime=<nom>). */
const flash = route.query.supprime ? tr('« {name} » supprimé.', { name: String(route.query.supprime) }) : '';
onMounted(() => flash && toast.success(flash));

const editPath = (item: ContentItem | 'nouveau') =>
  `${base.value}/contenus/${collection.value!.segment}/${item === 'nouveau' ? 'nouveau' : item.id}`;

function say(text: string, failed = false) {
  if (failed) toast.error(text);
  else toast.success(text);
}

async function setShown(item: ContentItem, shown: boolean) {
  const c = collection.value!;
  const key = c.visibility.key;
  const value = key === 'status' ? (shown ? 'PUBLISHED' : 'DRAFT') : shown;
  const before = item[key];
  item[key] = value;
  try {
    const saved = await api<ContentItem>(`/admin/${c.endpoint}/${item.id}`, { method: 'PATCH', body: { [key]: value } });
    Object.assign(item, saved);
    say(`« ${c.label(item)} » : ${(shown ? c.visibility.on : c.visibility.off).toLowerCase()}.`);
  } catch (e) {
    item[key] = before;
    say(apiErrorMessage(e), true);
  }
}

async function move(index: number, step: -1 | 1) {
  const c = collection.value!;
  const previous = items.value;
  const list = [...previous];
  const [item] = list.splice(index, 1);
  list.splice(index + step, 0, item!);
  items.value = list;
  busy.value = true;
  try {
    await api(`/admin/${c.endpoint}/order`, { method: 'PUT', body: { ids: list.map((i) => i.id) } });
    say(tr('« {name} » placé en position {position} sur {total}.', { name: c.label(item!), position: index + step + 1, total: list.length }));
  } catch (e) {
    items.value = previous;
    say(apiErrorMessage(e, tr('L’ordre n’a pas pu être enregistré.')), true);
  } finally {
    busy.value = false;
  }
}

async function remove(item: ContentItem) {
  const c = collection.value!;
  try {
    await api(`/admin/${c.endpoint}/${item.id}`, { method: 'DELETE' });
    items.value = items.value.filter((i) => i.id !== item.id);
    say(tr('« {name} » supprimé.', { name: c.label(item) }));
  } catch (e) {
    say(apiErrorMessage(e), true);
  } finally {
    confirmDelete.value = null;
  }
}

const shownCount = computed(() => items.value.filter((i) => isShown(collection.value!, i)).length);
const summary = computed(() => {
  const c = collection.value!;
  const n = items.value.length;
  if (!n) return '';
  const hidden = n - shownCount.value;
  return trn(n, '{n} élément', '{n} éléments') + (hidden ? tr(', dont {n} {state}', { n: hidden, state: tr(c.visibility.off).toLowerCase() }) : '');
});
</script>

<template>
  <div v-if="!collection" class="rounded-2xl bg-surface px-5 py-12 text-center">
    <h1 class="text-2xl">{{ tr('Rubrique introuvable') }}</h1>
    <p class="mt-2 text-ardoise">{{ tr('Cette adresse ne correspond à aucun contenu du site.') }}</p>
    <AppButton class="mt-6" variant="contour" :to="`${base}/contenus`">{{ tr('Voir les contenus') }}</AppButton>
  </div>

  <div v-else>
    <AdminPageHeader :title="collection.title" :description="tr('Sur le site : {where}', { where: collection.where })">
      <template v-if="!['actualites', 'offres'].includes(collection.segment)" #before>
        <NuxtLink :to="`${base}/contenus`" class="mb-2 inline-block text-[0.9375rem] text-ardoise underline underline-offset-4 hover:text-nuit">
          {{ tr('Contenus') }}
        </NuxtLink>
      </template>
      <template #actions>
        <AppButton :to="editPath('nouveau')">{{ tr('Ajouter {one}', { one: collection.one }) }}</AppButton>
      </template>
    </AdminPageHeader>


    <div v-if="items.length" class="rounded-2xl bg-surface">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-trait px-5 py-3 text-[0.9375rem] text-ardoise">
        <span>{{ summary }}</span>
        <span>{{ collection.reorderable ? tr('Dans l’ordre d’affichage sur le site') : tr('Du plus récent au plus ancien') }}</span>
      </div>
      <ul class="divide-y divide-trait">
        <li v-for="(item, index) in items" :key="item.id" class="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
          <div
            v-if="collection.thumbnail"
            class="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-trait bg-brume"
          >
            <img
              v-if="mediaUrl(collection.thumbnail(item))"
              :src="mediaUrl(collection.thumbnail(item))!"
              alt=""
              class="size-full object-contain"
              loading="lazy"
            />
            <ImageIcon v-else class="size-5 text-ardoise-clair" aria-hidden="true" />
          </div>

          <div class="min-w-0 flex-1 basis-60">
            <NuxtLink :to="editPath(item)" class="font-semibold underline-offset-4 hover:underline">
              {{ collection.label(item) || tr('Sans titre') }}
            </NuxtLink>
            <p v-if="collection.detail?.(item)" class="mt-0.5 line-clamp-1 text-[0.9375rem] text-ardoise">
              {{ collection.detail(item) }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <AdminToggle
              :model-value="isShown(collection, item)"
              :label="`${collection.visibility.on} : ${collection.label(item)}`"
              :on="collection.visibility.on"
              :off="collection.visibility.off"
              class="w-32"
              @update:model-value="(v) => setShown(item, v)"
            />

            <span v-if="collection.reorderable" class="flex">
              <button
                type="button"
                class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                :disabled="index === 0 || busy"
                @click="move(index, -1)"
              >
                <ArrowUp class="size-5" aria-hidden="true" />
                <span class="sr-only">{{ tr('Monter « {name} »', { name: collection.label(item) }) }}</span>
              </button>
              <button
                type="button"
                class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                :disabled="index === items.length - 1 || busy"
                @click="move(index, 1)"
              >
                <ArrowDown class="size-5" aria-hidden="true" />
                <span class="sr-only">{{ tr('Descendre « {name} »', { name: collection.label(item) }) }}</span>
              </button>
            </span>

            <a
              v-if="collection.publicPrefix && isShown(collection, item)"
              :href="`${collection.publicPrefix}${item.slug}`"
              target="_blank"
              rel="noopener"
              class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit"
            >
              <ExternalLink class="size-5" aria-hidden="true" />
              <span class="sr-only">{{ tr('Voir « {name} » sur le site (nouvel onglet)', { name: collection.label(item) }) }}</span>
            </a>

            <template v-if="confirmDelete === item.id">
              <span class="text-sm text-ardoise">{{ tr('Supprimer définitivement ?') }}</span>
              <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="remove(item)">
                {{ tr('Supprimer') }}
              </button>
              <button type="button" class="font-medium underline underline-offset-4" @click="confirmDelete = null">
                {{ tr('Annuler') }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="text-[0.9375rem] font-medium text-ardoise underline underline-offset-4 hover:text-nuit"
              @click="confirmDelete = item.id"
            >
              {{ tr('Supprimer') }}<span class="sr-only"> « {{ collection.label(item) }} »</span>
            </button>
          </div>
        </li>
      </ul>
    </div>

    <AdminEmptyState
      v-else-if="loaded && !loadFailed"
      :icon="emptyIcon"
      :title="tr('Rien pour le moment.')"
      :text="tr('Ce qui sera ajouté ici apparaîtra sur le site : {where}', { where: collection.where.toLowerCase() })"
      class="rounded-2xl bg-surface"
    >
      <AppButton :to="editPath('nouveau')">{{ tr('Ajouter {one}', { one: collection.one }) }}</AppButton>
    </AdminEmptyState>
    <p v-else-if="!loaded" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>
  </div>
</template>
