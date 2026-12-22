<script setup lang="ts">
import type { AdminMedia } from '#shared/types/admin';
import type { HomeImageSlot, PageImageSlot } from '#shared/types/site';

type Slot = HomeImageSlot | PageImageSlot;

/**
 * Photos d'un réglage (home_images ou page_images), choisies dans les Images.
 * Sans photo choisie, le site affiche sa photo par défaut (utils/site-photos.ts).
 */
const props = defineProps<{
  /** Identifiant du titre, pour l'ancre et aria-labelledby. */
  id: string;
  title: string;
  setting: 'home_images' | 'page_images';
  /** Lecture des photos choisies : /admin/home-images ou /admin/page-images. */
  source: string;
  slots: readonly { slot: Slot; label: string; help: string }[];
}>();

const api = useAdminApi();
const photos = reactive<Partial<Record<Slot, AdminMedia | null>>>({});
const loaded = ref(false);
const saving = ref(false);
const message = ref('');
const error = ref('');

onMounted(async () => {
  try {
    Object.assign(photos, await api<Record<Slot, AdminMedia | null>>(props.source));
  } catch (e) {
    error.value = apiErrorMessage(e, 'Les photos n’ont pas pu être chargées.');
  } finally {
    loaded.value = true;
  }
});

async function save() {
  message.value = '';
  error.value = '';
  saving.value = true;
  try {
    const body = Object.fromEntries(props.slots.map(({ slot }) => [slot, photos[slot]?.id ?? null]));
    await api(`/admin/settings/${props.setting}`, { method: 'PUT', body });
    message.value = 'Photos enregistrées. Le site est à jour d’ici une minute.';
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="rounded-2xl bg-white p-6 sm:p-8" :aria-labelledby="id">
    <h2 :id="id" class="scroll-mt-24 text-xl">{{ title }}</h2>
    <p class="mt-1 text-[0.9375rem] text-ardoise">
      Choisies dans les Images. Sans photo choisie, le site affiche sa photo par défaut.
      Pensez à décrire chaque photo dans les Images (texte lu aux personnes malvoyantes).
    </p>
    <p v-if="!loaded" class="mt-6 text-ardoise" role="status">Chargement…</p>
    <form v-else class="mt-6 space-y-8" @submit.prevent="save">
      <div class="grid gap-8 md:grid-cols-3">
        <AdminImageField
          v-for="field in slots"
          :id="`${id}-${field.slot}`"
          :key="field.slot"
          :model-value="photos[field.slot] ?? null"
          :label="field.label"
          :help="field.help"
          :fallback="sitePhoto(field.slot, null, '').src"
          @update:model-value="(m) => (photos[field.slot] = m)"
        />
      </div>
      <div class="flex flex-wrap items-center gap-4">
        <AppButton type="submit" :disabled="saving" class="disabled:opacity-40">
          {{ saving ? 'Enregistrement…' : 'Enregistrer les photos' }}
        </AppButton>
        <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
        <p v-else class="text-[0.9375rem]" role="status">{{ message }}</p>
      </div>
    </form>
  </section>
</template>
