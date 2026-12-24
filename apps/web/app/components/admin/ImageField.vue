<script setup lang="ts">
import type { AdminMedia } from '#shared/types/admin';
import { ImageIcon } from '@lucide/vue';

/**
 * Une image choisie dans la médiathèque (ou aucune).
 * fallback : image affichée sur le site quand aucune n'est choisie.
 */
defineProps<{ id: string; label: string; help?: string; fallback?: string }>();
const model = defineModel<AdminMedia | null>({ required: true });
const picking = ref(false);
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="font-medium">{{ label }}</legend>
    <p v-if="help" class="mt-1 text-sm text-ardoise">{{ help }}</p>
    <div class="mt-3 flex flex-wrap items-center gap-4">
      <div class="grid size-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-trait bg-brume">
        <img
          v-if="model && mediaUrl(model)"
          :src="mediaUrl(model)!"
          :alt="model.alt?.fr || ''"
          class="size-full object-contain"
        />
        <img v-else-if="fallback" :src="fallback" alt="" class="size-full object-cover" />
        <ImageIcon v-else class="size-7 text-ardoise-clair" aria-hidden="true" />
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <AppButton variant="contour" @click="picking = true">
          {{ model ? tr('Changer') : tr('Choisir une image') }}<span v-if="model" class="sr-only"> : {{ label }}</span>
        </AppButton>
        <button
          v-if="model"
          type="button"
          class="text-[0.9375rem] font-medium text-ardoise underline underline-offset-4 hover:text-nuit"
          @click="model = null"
        >
          {{ tr('Retirer') }}<span class="sr-only"> : {{ label }}</span>
        </button>
        <span v-else class="text-sm text-ardoise">{{ fallback ? tr('Photo par défaut du site.') : tr('Aucune image.') }}</span>
      </div>
    </div>
    <AdminMediaPicker v-model:open="picking" :title="label" @pick="(list) => (model = list[0] ?? model)" />
  </fieldset>
</template>
