<script setup lang="ts">
import type { AdminMedia } from '#shared/types/admin';
import { Images, Upload } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Images') });

const api = useAdminApi();
const toast = useToast();
const { pending, errors: uploadErrors, upload } = useMediaUpload();
const LIMIT = 48;
const base = useAdminBase();

/** Photos d'en-tête des pages intérieures. */
const PAGE_PHOTOS = [
  { slot: 'request', label: tr('Page « Faire une demande »'), help: tr('À côté du formulaire. Format paysage conseillé.') },
  { slot: 'news', label: tr('Page « Actualités »'), help: tr('À droite du titre. Format paysage conseillé.') },
  { slot: 'careers', label: tr('Page « Carrières »'), help: tr('À droite du titre. Format paysage conseillé.') },
] as const;

const items = ref<AdminMedia[]>([]);
const page = ref(1);
const hasMore = ref(false);
const loaded = ref(false);
const editing = ref<string | null>(null);
const altForm = reactive({ fr: '', en: '' });
const confirmDelete = ref<string | null>(null);
const dragging = ref(false);

/** Chargement en échec : pas de « Aucune image » trompeur. */
const loadFailed = ref(false);

async function load(more = false) {
  page.value = more ? page.value + 1 : 1;
  try {
    const batch = await api<AdminMedia[]>('/admin/media', { query: { page: page.value, limit: LIMIT } });
    items.value = more ? [...items.value, ...batch] : batch;
    hasMore.value = batch.length === LIMIT;
    loadFailed.value = false;
  } catch (e) {
    loadFailed.value = true;
    toast.error(apiErrorMessage(e, tr('Les images n’ont pas pu être chargées.')));
  } finally {
    loaded.value = true;
  }
}
onMounted(() => load());

async function send(files: FileList | File[]) {
  const added = await upload(files);
  items.value = [...added, ...items.value];
  if (uploadErrors.value.length) {
    const n = uploadErrors.value.length;
    toast.error(n > 1 ? tr('{n} fichiers n’ont pas été envoyés. Le détail est sous le bouton.', { n }) : uploadErrors.value[0]!);
  }
  if (added.length) {
    toast.success(trn(added.length, '{n} image ajoutée. Pensez à la décrire.', '{n} images ajoutées. Pensez à les décrire.'));
  }
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files?.length) send(input.files).finally(() => (input.value = ''));
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  if (event.dataTransfer?.files.length) send(event.dataTransfer.files);
}

function startEdit(media: AdminMedia) {
  editing.value = media.id;
  altForm.fr = media.alt?.fr ?? '';
  altForm.en = media.alt?.en ?? '';
}

async function saveAlt(media: AdminMedia) {
  try {
    const alt = altForm.en.trim() ? { fr: altForm.fr.trim(), en: altForm.en.trim() } : { fr: altForm.fr.trim() };
    const saved = await api<AdminMedia>(`/admin/media/${media.id}`, { method: 'PATCH', body: { alt } });
    media.alt = saved.alt;
    editing.value = null;
    toast.success(tr('Description enregistrée.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

async function remove(media: AdminMedia) {
  try {
    await api(`/admin/media/${media.id}`, { method: 'DELETE' });
    items.value = items.value.filter((m) => m.id !== media.id);
    toast.success(tr('Image supprimée.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    confirmDelete.value = null;
  }
}

const sizeLabel = (bytes?: number) =>
  bytes == null ? '' : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} Ko` : `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Images')"
      :description="tr('Toutes les images du site. Chaque image est convertie pour le web en trois tailles ; décrivez-la pour les lecteurs d’écran et Google.')"
    />

    <AdminPhotoSlots
      id="titre-photos-pages"
      class="mb-8"
      :title="tr('Photos des pages')"
      setting="page_images"
      source="/admin/page-images"
      :slots="PAGE_PHOTOS"
    />
    <p class="-mt-4 mb-8 text-[0.9375rem] text-ardoise">
      {{ tr('Les photos de l’accueil se changent dans') }}
      <NuxtLink :to="`${base}/accueil#titre-photos`" class="font-medium text-nuit underline underline-offset-4">{{ tr('Page d’accueil') }}</NuxtLink>.
    </p>

    <div
      class="mb-6 rounded-2xl border-2 border-dashed bg-surface px-6 py-8 text-center transition-colors duration-150"
      :class="dragging ? 'border-nuit bg-brume' : 'border-trait'"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <label
        class="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-action px-5 font-semibold text-encre hover:bg-action-vif focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-nuit"
      >
        <Upload class="size-5" aria-hidden="true" />
        {{ tr('Envoyer des images') }}
        <input type="file" :accept="MEDIA_ACCEPT" multiple class="sr-only" @change="onFiles" />
      </label>
      <p class="mt-3 text-[0.9375rem] text-ardoise">
        {{ tr('Ou déposez-les ici. JPEG, PNG, WebP, AVIF, GIF ou SVG, 10 Mo au plus chacune.') }}
      </p>
      <p v-if="pending" class="mt-3 font-medium" role="status">
        {{ trn(pending, 'Envoi en cours, {n} image restante…', 'Envoi en cours, {n} images restantes…') }}
      </p>
    </div>

    <ul v-if="uploadErrors.length" role="alert" class="mb-4 space-y-1 font-medium text-erreur">
      <li v-for="e in uploadErrors" :key="e">{{ e }}</li>
    </ul>

    <ul v-if="items.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      <li v-for="media in items" :key="media.id" class="flex flex-col overflow-hidden rounded-2xl bg-surface">
        <div class="aspect-[4/3] overflow-hidden border-b border-trait bg-surface p-2">
          <img :src="mediaUrl(media) ?? ''" :alt="media.alt?.fr || ''" class="size-full object-contain" loading="lazy" />
        </div>
        <div class="flex flex-1 flex-col p-4">
          <p class="truncate font-medium" :title="media.originalName">{{ media.originalName }}</p>
          <p class="text-sm text-ardoise">
            {{ media.width }} × {{ media.height }} px, {{ sizeLabel(media.sizeBytes) }}
          </p>

          <form v-if="editing === media.id" class="mt-3 space-y-3" @submit.prevent="saveAlt(media)">
            <div>
              <label :for="`alt-fr-${media.id}`" class="block text-sm font-medium">{{ tr('Description en français') }}</label>
              <input :id="`alt-fr-${media.id}`" v-model="altForm.fr" required maxlength="300" class="champ mt-1" />
            </div>
            <div>
              <label :for="`alt-en-${media.id}`" class="block text-sm font-medium">{{ tr('En anglais, facultatif') }}</label>
              <input :id="`alt-en-${media.id}`" v-model="altForm.en" maxlength="300" lang="en" class="champ mt-1" />
            </div>
            <div class="flex gap-3">
              <AppButton type="submit">{{ tr('Enregistrer') }}</AppButton>
              <AppButton variant="contour" @click="editing = null">{{ tr('Annuler') }}</AppButton>
            </div>
          </form>
          <template v-else>
            <p class="mt-3 flex-1 text-[0.9375rem]" :class="media.alt?.fr ? '' : 'text-ardoise'">
              {{ media.alt?.fr || tr('Pas encore de description.') }}
            </p>
            <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" class="text-[0.9375rem] font-medium underline underline-offset-4" @click="startEdit(media)">
                {{ media.alt?.fr ? tr('Modifier la description') : tr('Décrire l’image') }}
              </button>
              <span class="flex-1" />
              <template v-if="confirmDelete === media.id">
                <span class="w-full text-sm text-ardoise">{{ tr('Les contenus qui l’utilisent n’auront plus cette image.') }}</span>
                <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="remove(media)">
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
                @click="confirmDelete = media.id"
              >
                {{ tr('Supprimer') }}<span class="sr-only">{{ ' ' + tr('l’image {name}', { name: media.originalName }) }}</span>
              </button>
            </div>
          </template>
        </div>
      </li>
    </ul>
    <AdminEmptyState
      v-else-if="loaded && !loadFailed"
      :icon="Images"
      :title="tr('Aucune image pour le moment.')"
      :text="tr('Envoyez vos images avec le bouton ci-dessus : elles pourront ensuite servir sur toutes les pages du site.')"
      class="rounded-2xl bg-surface"
    />
    <p v-else-if="!loaded" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <div v-if="hasMore" class="mt-6 text-center">
      <AppButton variant="contour" @click="load(true)">{{ tr('Afficher plus d’images') }}</AppButton>
    </div>
  </div>
</template>
