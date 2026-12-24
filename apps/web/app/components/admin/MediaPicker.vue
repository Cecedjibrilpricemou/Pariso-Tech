<script setup lang="ts">
import type { AdminMedia } from '#shared/types/admin';
import { Check, Upload, X } from '@lucide/vue';

/**
 * Fenêtre de choix d'image : la médiathèque, avec envoi de nouvelles images.
 * Une image envoyée ici est aussitôt sélectionnée.
 */
const props = defineProps<{ multiple?: boolean; title?: string }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ pick: [media: AdminMedia[]] }>();

const api = useAdminApi();
const { pending, errors, upload } = useMediaUpload();
const LIMIT = 48;

const dialog = ref<HTMLDialogElement>();
const items = ref<AdminMedia[]>([]);
const page = ref(1);
const hasMore = ref(false);
const loading = ref(false);
const loadError = ref('');
const selected = ref<AdminMedia[]>([]);

async function load(more = false) {
  loading.value = true;
  loadError.value = '';
  page.value = more ? page.value + 1 : 1;
  try {
    const batch = await api<AdminMedia[]>('/admin/media', { query: { page: page.value, limit: LIMIT } });
    items.value = more ? [...items.value, ...batch] : batch;
    hasMore.value = batch.length === LIMIT;
  } catch (e) {
    loadError.value = apiErrorMessage(e, tr('La médiathèque n’a pas pu être chargée.'));
  } finally {
    loading.value = false;
  }
}

watch(open, (value) => {
  if (value) {
    selected.value = [];
    errors.value = [];
    dialog.value?.showModal();
    load();
  } else if (dialog.value?.open) {
    dialog.value.close();
  }
});

const isSelected = (media: AdminMedia) => selected.value.some((m) => m.id === media.id);

function toggle(media: AdminMedia) {
  if (!props.multiple) {
    selected.value = isSelected(media) ? [] : [media];
    return;
  }
  selected.value = isSelected(media) ? selected.value.filter((m) => m.id !== media.id) : [...selected.value, media];
}

async function onFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files?.length) return;
  const added = await upload(input.files);
  input.value = '';
  items.value = [...added, ...items.value];
  selected.value = props.multiple ? [...selected.value, ...added] : added.slice(-1);
}

function confirm() {
  emit('pick', selected.value);
  open.value = false;
}

const altOf = (media: AdminMedia) => media.alt?.fr || media.originalName || tr('Image sans description');
const confirmLabel = computed(() => {
  const n = selected.value.length;
  if (!props.multiple) return tr('Choisir cette image');
  return n > 1 ? tr('Ajouter {n} images', { n }) : tr('Ajouter l’image');
});
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto max-h-[min(90dvh,52rem)] w-[min(64rem,calc(100vw-2rem))] rounded-2xl bg-surface p-0 text-nuit backdrop:bg-encre/60"
    aria-labelledby="titre-mediatheque"
    @close="open = false"
  >
    <div class="flex max-h-[min(90dvh,52rem)] flex-col">
      <div class="flex items-center justify-between gap-4 border-b border-trait px-6 py-4">
        <h2 id="titre-mediatheque" class="text-xl">{{ title ?? (multiple ? tr('Choisir des images') : tr('Choisir une image')) }}</h2>
        <button
          type="button"
          class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit"
          @click="open = false"
        >
          <X class="size-5" aria-hidden="true" />
          <span class="sr-only">{{ tr('Fermer') }}</span>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto px-6 py-5">
        <div class="flex flex-wrap items-center gap-3">
          <label
            class="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-nuit px-4 font-medium focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-nuit hover:bg-brume"
          >
            <Upload class="size-5" aria-hidden="true" />
            {{ multiple ? tr('Envoyer des images') : tr('Envoyer une image') }}
            <input type="file" :accept="MEDIA_ACCEPT" :multiple="multiple" class="sr-only" @change="onFiles" />
          </label>
          <p class="text-sm text-ardoise">{{ tr('JPEG, PNG, WebP, AVIF, GIF ou SVG, 10 Mo au plus. Converties pour le web.') }}</p>
        </div>
        <p v-if="pending" class="mt-3 text-[0.9375rem]" role="status">
          {{ trn(pending, 'Envoi en cours, {n} image restante…', 'Envoi en cours, {n} images restantes…') }}
        </p>
        <ul v-if="errors.length" role="alert" class="mt-3 space-y-1 font-medium text-erreur">
          <li v-for="error in errors" :key="error">{{ error }}</li>
        </ul>

        <ul v-if="items.length" class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <li v-for="media in items" :key="media.id">
            <button
              type="button"
              class="group relative block aspect-square w-full overflow-hidden rounded-lg border bg-brume"
              :class="isSelected(media) ? 'border-nuit ring-3 ring-nuit' : 'border-trait hover:border-ardoise'"
              :aria-pressed="isSelected(media)"
              @click="toggle(media)"
              @dblclick="!multiple && confirm()"
            >
              <img :src="mediaUrl(media) ?? ''" :alt="altOf(media)" class="size-full object-contain" loading="lazy" />
              <span
                v-if="isSelected(media)"
                class="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-encre text-white"
                aria-hidden="true"
              >
                <Check class="size-4" />
              </span>
            </button>
          </li>
        </ul>
        <p v-else-if="loadError" role="alert" class="mt-6 font-medium text-erreur">{{ loadError }}</p>
        <p v-else-if="!loading" class="mt-6 rounded-xl bg-brume px-5 py-10 text-center text-ardoise">
          {{ tr('La médiathèque est vide. Envoyez une première image.') }}
        </p>
        <p v-else class="mt-6 text-ardoise" role="status">{{ tr('Chargement…') }}</p>

        <div v-if="hasMore" class="mt-5 text-center">
          <AppButton variant="contour" :disabled="loading" @click="load(true)">{{ tr('Afficher plus d’images') }}</AppButton>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-3 border-t border-trait px-6 py-4">
        <p v-if="multiple && selected.length" class="mr-auto text-[0.9375rem] text-ardoise" role="status">
          {{ trn(selected.length, '{n} sélectionnée', '{n} sélectionnées') }}
        </p>
        <AppButton variant="contour" @click="open = false">{{ tr('Annuler') }}</AppButton>
        <AppButton :disabled="!selected.length || pending > 0" class="disabled:opacity-40" @click="confirm">
          {{ confirmLabel }}
        </AppButton>
      </div>
    </div>
  </dialog>
</template>
