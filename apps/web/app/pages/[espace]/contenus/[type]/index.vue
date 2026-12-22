<script setup lang="ts">
import type { ContentItem } from '#shared/types/admin';
import { ArrowDown, ArrowUp, BriefcaseBusiness, ExternalLink, ImageIcon, LayoutGrid, Newspaper } from '@lucide/vue';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const api = useAdminApi();
const base = useAdminBase();

const collection = computed(() => collectionFor(route.params.type));
/** Icône de la rubrique vide, comme dans le menu. */
const emptyIcon = computed(() =>
  collection.value?.segment === 'actualites' ? Newspaper : collection.value?.segment === 'offres' ? BriefcaseBusiness : LayoutGrid,
);
useHead({ title: () => collection.value?.title ?? 'Rubrique introuvable' });

const items = ref<ContentItem[]>([]);
const loaded = ref(false);
const message = ref('');
const error = ref('');
const confirmDelete = ref<string | null>(null);
const busy = ref(false);

async function load() {
  if (!collection.value) return;
  try {
    items.value = await api<ContentItem[]>(`/admin/${collection.value.endpoint}`);
  } catch (e) {
    error.value = apiErrorMessage(e, 'La liste n’a pas pu être chargée.');
  } finally {
    loaded.value = true;
  }
}
onMounted(load);

/** Retour du formulaire après une suppression (?supprime=<nom>). */
const flash = route.query.supprime ? `« ${route.query.supprime} » supprimé.` : '';
if (flash) message.value = flash;

const editPath = (item: ContentItem | 'nouveau') =>
  `${base.value}/contenus/${collection.value!.segment}/${item === 'nouveau' ? 'nouveau' : item.id}`;

function say(text: string, failed = false) {
  message.value = failed ? '' : text;
  error.value = failed ? text : '';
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
    say(`« ${c.label(item!)} » placé en position ${index + step + 1} sur ${list.length}.`);
  } catch (e) {
    items.value = previous;
    say(apiErrorMessage(e, 'L’ordre n’a pas pu être enregistré.'), true);
  } finally {
    busy.value = false;
  }
}

async function remove(item: ContentItem) {
  const c = collection.value!;
  try {
    await api(`/admin/${c.endpoint}/${item.id}`, { method: 'DELETE' });
    items.value = items.value.filter((i) => i.id !== item.id);
    say(`« ${c.label(item)} » supprimé.`);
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
  return `${n} élément${n > 1 ? 's' : ''}${hidden ? `, dont ${hidden} ${c.visibility.off.toLowerCase()}${hidden > 1 ? 's' : ''}` : ''}`;
});
</script>

<template>
  <div v-if="!collection" class="rounded-2xl bg-white px-5 py-12 text-center">
    <h1 class="text-2xl">Rubrique introuvable</h1>
    <p class="mt-2 text-ardoise">Cette adresse ne correspond à aucun contenu du site.</p>
    <AppButton class="mt-6" variant="contour" :to="`${base}/contenus`">Voir les contenus</AppButton>
  </div>

  <div v-else>
    <AdminPageHeader :title="collection.title" :description="`Sur le site : ${collection.where}`">
      <template v-if="!['actualites', 'offres'].includes(collection.segment)" #before>
        <NuxtLink :to="`${base}/contenus`" class="mb-2 inline-block text-[0.9375rem] text-ardoise underline underline-offset-4 hover:text-nuit">
          Contenus
        </NuxtLink>
      </template>
      <template #actions>
        <AppButton :to="editPath('nouveau')">Ajouter {{ collection.one }}</AppButton>
      </template>
    </AdminPageHeader>

    <p v-if="error" role="alert" class="mb-4 font-medium text-erreur">{{ error }}</p>
    <p class="mb-4 min-h-6 text-[0.9375rem]" role="status">{{ message }}</p>

    <div v-if="items.length" class="rounded-2xl bg-white">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-trait px-5 py-3 text-[0.9375rem] text-ardoise">
        <span>{{ summary }}</span>
        <span>{{ collection.reorderable ? 'Dans l’ordre d’affichage sur le site' : 'Du plus récent au plus ancien' }}</span>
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
              {{ collection.label(item) || 'Sans titre' }}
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
                <span class="sr-only">Monter « {{ collection.label(item) }} »</span>
              </button>
              <button
                type="button"
                class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                :disabled="index === items.length - 1 || busy"
                @click="move(index, 1)"
              >
                <ArrowDown class="size-5" aria-hidden="true" />
                <span class="sr-only">Descendre « {{ collection.label(item) }} »</span>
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
              <span class="sr-only">Voir « {{ collection.label(item) }} » sur le site (nouvel onglet)</span>
            </a>

            <template v-if="confirmDelete === item.id">
              <span class="text-sm text-ardoise">Supprimer définitivement ?</span>
              <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="remove(item)">
                Supprimer
              </button>
              <button type="button" class="font-medium underline underline-offset-4" @click="confirmDelete = null">
                Annuler
              </button>
            </template>
            <button
              v-else
              type="button"
              class="text-[0.9375rem] font-medium text-ardoise underline underline-offset-4 hover:text-nuit"
              @click="confirmDelete = item.id"
            >
              Supprimer<span class="sr-only"> « {{ collection.label(item) }} »</span>
            </button>
          </div>
        </li>
      </ul>
    </div>

    <AdminEmptyState
      v-else-if="loaded && !error"
      :icon="emptyIcon"
      title="Rien pour le moment."
      :text="`Ce qui sera ajouté ici apparaîtra sur le site : ${collection.where.toLowerCase()}`"
      class="rounded-2xl bg-white"
    >
      <AppButton :to="editPath('nouveau')">Ajouter {{ collection.one }}</AppButton>
    </AdminEmptyState>
    <p v-else-if="!loaded" class="text-ardoise" role="status">Chargement…</p>
  </div>
</template>
