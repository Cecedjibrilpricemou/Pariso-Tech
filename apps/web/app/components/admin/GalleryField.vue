<script setup lang="ts">
import type { AdminMedia } from '#shared/types/admin';
import { ChevronLeft, ChevronRight, X } from '@lucide/vue';

/** Images ordonnées (captures, photos) : ajout, déplacement, retrait. */
const props = defineProps<{ id: string; label: string; help?: string; max: number }>();
const model = defineModel<AdminMedia[]>({ required: true });
const picking = ref(false);
const status = ref('');

function add(list: AdminMedia[]) {
  const known = new Set(model.value.map((m) => m.id));
  const fresh = list.filter((m) => !known.has(m.id));
  const room = props.max - model.value.length;
  model.value = [...model.value, ...fresh.slice(0, room)];
  status.value =
    fresh.length > room
      ? `${room} image${room > 1 ? 's' : ''} ajoutée${room > 1 ? 's' : ''} : ${props.max} au plus.`
      : `${fresh.length} image${fresh.length > 1 ? 's' : ''} ajoutée${fresh.length > 1 ? 's' : ''}.`;
}

function move(index: number, step: -1 | 1) {
  const list = [...model.value];
  const [item] = list.splice(index, 1);
  list.splice(index + step, 0, item!);
  model.value = list;
  status.value = `Image déplacée en position ${index + step + 1}.`;
}

function remove(index: number) {
  model.value = model.value.filter((_, i) => i !== index);
  status.value = 'Image retirée.';
}
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="font-medium">{{ label }}</legend>
    <p v-if="help" class="mt-1 text-sm text-ardoise">{{ help }}</p>

    <ol v-if="model.length" class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <li v-for="(media, index) in model" :key="media.id" class="overflow-hidden rounded-lg border border-trait bg-surface">
        <div class="relative aspect-video overflow-hidden bg-brume">
          <img :src="mediaUrl(media) ?? ''" :alt="media.alt?.fr || ''" class="size-full object-contain" loading="lazy" />
          <span class="absolute top-2 left-2 rounded bg-encre px-1.5 text-sm font-semibold text-white tabular-nums">
            {{ index + 1 }}
          </span>
        </div>
        <div class="flex items-center justify-between px-1 py-1">
          <span class="flex">
            <button
              type="button"
              class="grid size-9 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
              :disabled="index === 0"
              @click="move(index, -1)"
            >
              <ChevronLeft class="size-5" aria-hidden="true" />
              <span class="sr-only">Avancer l’image {{ index + 1 }}</span>
            </button>
            <button
              type="button"
              class="grid size-9 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
              :disabled="index === model.length - 1"
              @click="move(index, 1)"
            >
              <ChevronRight class="size-5" aria-hidden="true" />
              <span class="sr-only">Reculer l’image {{ index + 1 }}</span>
            </button>
          </span>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-erreur"
            @click="remove(index)"
          >
            <X class="size-5" aria-hidden="true" />
            <span class="sr-only">Retirer l’image {{ index + 1 }}</span>
          </button>
        </div>
      </li>
    </ol>

    <div class="mt-3 flex flex-wrap items-center gap-3">
      <AppButton variant="contour" :disabled="model.length >= max" class="disabled:opacity-40" @click="picking = true">
        Ajouter des images
      </AppButton>
      <span class="text-sm text-ardoise">{{ model.length }} sur {{ max }}</span>
      <span class="sr-only" role="status">{{ status }}</span>
    </div>
    <AdminMediaPicker v-model:open="picking" multiple :title="label" @pick="add" />
  </fieldset>
</template>
