<script setup lang="ts">
import type { AdminMedia, ContentItem } from '#shared/types/admin';
import { ExternalLink } from '@lucide/vue';
import type { FormState } from '~/utils/content-form';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const api = useAdminApi();
const toast = useToast();
const base = useAdminBase();

const collection = computed(() => collectionFor(route.params.type));
const isNew = computed(() => route.params.id === 'nouveau');
const listPath = computed(() => `${base.value}/contenus/${collection.value?.segment}`);

const item = ref<ContentItem | null>(null);
const state = ref<FormState>({});
const initial = ref<FormState | null>(null);
const snapshot = ref('');
const status = ref<'loading' | 'ready' | 'missing'>('loading');
const saving = ref(false);
const confirmDelete = ref(false);
/** Ajoutés depuis l'ouverture du formulaire : on peut en publier plusieurs à la suite. */
const added = ref<{ id: string; label: string }[]>([]);
/** Change à chaque ajout : le formulaire est recréé, tous les champs repartent à vide. */
const formKey = ref(0);
const formEl = ref<HTMLFormElement | null>(null);

const title = computed(() => {
  const c = collection.value;
  if (!c) return tr('Rubrique introuvable');
  if (isNew.value) return tr('Ajouter {one}', { one: c.one });
  return (item.value && c.label(item.value)) || tr('Sans titre');
});
useHead({ title });

function fill(source: ContentItem | null) {
  item.value = source;
  state.value = formStateFor(collection.value!, source);
  initial.value = source ? formStateFor(collection.value!, source) : null;
  snapshot.value = JSON.stringify(state.value);
}

async function load() {
  confirmDelete.value = false;
  if (!collection.value) return;
  if (isNew.value) {
    fill(null);
    status.value = 'ready';
    return;
  }
  status.value = 'loading';
  try {
    fill(await api<ContentItem>(`/admin/${collection.value.endpoint}/${route.params.id}`));
    status.value = 'ready';
  } catch {
    status.value = 'missing';
  }
}
watch(() => route.params.id, load, { immediate: true });

const dirty = computed(() => status.value === 'ready' && JSON.stringify(state.value) !== snapshot.value);

async function save() {
  const c = collection.value!;
  const body = payloadFor(c, state.value, initial.value);
  if (!isNew.value && Object.keys(body).length === 0) {
    toast.info(tr('Aucune modification à enregistrer.'));
    return;
  }
  saving.value = true;
  try {
    if (isNew.value) {
      const saved = await api<ContentItem>(`/admin/${c.endpoint}`, { method: 'POST', body });
      const label = c.label(saved) || tr('Élément');
      added.value = [{ id: saved.id, label }, ...added.value];
      // Formulaire vidé pour publier le suivant.
      fill(null);
      formKey.value++;
      toast.success(tr('« {name} » est ajouté. Le formulaire est vide pour ajouter le suivant.', { name: label }), tr('Ajouté'), {
        label: tr('Modifier ce que je viens d’ajouter'),
        to: `${listPath.value}/${saved.id}`,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      await nextTick();
      formEl.value?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true });
    } else {
      fill(await api<ContentItem>(`/admin/${c.endpoint}/${item.value!.id}`, { method: 'PATCH', body }));
      toast.success(tr('Modifications enregistrées. Le site est à jour d’ici une minute.'));
    }
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    toast.error(
      status === 409
        ? tr('Cette adresse de page est déjà utilisée par un autre élément : choisissez-en une autre.')
        : apiErrorMessage(e, tr('L’enregistrement a échoué. Réessayez.')),
    );
  } finally {
    saving.value = false;
  }
}

async function remove() {
  const c = collection.value!;
  try {
    await api(`/admin/${c.endpoint}/${item.value!.id}`, { method: 'DELETE' });
    snapshot.value = JSON.stringify(state.value);
    await navigateTo({ path: listPath.value, query: { supprime: c.label(item.value!) || tr('Élément') } });
  } catch (e) {
    toast.error(apiErrorMessage(e));
    confirmDelete.value = false;
  }
}

// Modifications non enregistrées : on prévient avant de quitter.
onBeforeRouteLeave(() => {
  if (dirty.value && !saving.value) {
    return window.confirm(tr('Quitter sans enregistrer ? Les modifications seront perdues.'));
  }
});
const warnUnload = (event: BeforeUnloadEvent) => {
  if (dirty.value) event.preventDefault();
};
onMounted(() => window.addEventListener('beforeunload', warnUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnUnload));

const publicUrl = computed(() => {
  const c = collection.value;
  if (!c?.publicPrefix || !item.value || !isShown(c, item.value)) return null;
  return `${c.publicPrefix}${item.value.slug}`;
});
const fieldId = (key: string) => `champ-${key}`;

/** Mise à jour d'un champ depuis un composant (valeur déjà au bon format). */
const set = (key: string) => (value: unknown) => {
  state.value[key] = value as FormState[string];
};
</script>

<template>
  <div v-if="!collection" class="rounded-2xl bg-surface px-5 py-12 text-center">
    <h1 class="text-2xl">{{ tr('Rubrique introuvable') }}</h1>
    <AppButton class="mt-6" variant="contour" :to="`${base}/contenus`">{{ tr('Voir les contenus') }}</AppButton>
  </div>

  <div v-else-if="status === 'missing'" class="rounded-2xl bg-surface px-5 py-12 text-center">
    <h1 class="text-2xl">{{ tr('Élément introuvable') }}</h1>
    <p class="mt-2 text-ardoise">{{ tr('Il a peut-être été supprimé.') }}</p>
    <AppButton class="mt-6" variant="contour" :to="listPath">{{ tr('Retour à la liste') }}</AppButton>
  </div>

  <div v-else>
    <AdminPageHeader :title="title">
      <template #before>
        <NuxtLink :to="listPath" class="mb-2 inline-block text-[0.9375rem] text-ardoise underline underline-offset-4 hover:text-nuit">
          {{ collection.title }}
        </NuxtLink>
      </template>
      <template v-if="publicUrl" #actions>
        <a
          :href="publicUrl"
          target="_blank"
          rel="noopener"
          class="inline-flex h-11 items-center gap-2 font-medium underline underline-offset-4"
        >
          <ExternalLink class="size-5" aria-hidden="true" />
          {{ tr('Voir sur le site') }}<span class="sr-only">{{ ' ' + tr('(nouvel onglet)') }}</span>
        </a>
      </template>
    </AdminPageHeader>

    <section
      v-if="isNew && added.length"
      class="mb-6 rounded-2xl border border-trait bg-surface p-5 sm:p-6"
      aria-labelledby="titre-ajoutes"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titre-ajoutes" class="text-lg">{{ tr('Ajoutés à l’instant ({n})', { n: added.length }) }}</h2>
        <NuxtLink :to="listPath" class="text-[0.9375rem] font-medium underline underline-offset-4">{{ tr('Voir toute la liste') }}</NuxtLink>
      </div>
      <ul class="mt-3 flex flex-wrap gap-2">
        <li v-for="entry in added" :key="entry.id">
          <NuxtLink
            :to="`${listPath}/${entry.id}`"
            class="inline-flex h-9 items-center rounded-full bg-brume px-4 text-[0.9375rem] font-medium hover:bg-trait"
          >
            {{ entry.label }}<span class="sr-only">{{ tr(', modifier') }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <p v-if="status === 'loading'" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <form v-else ref="formEl" :key="formKey" class="space-y-6" @submit.prevent="save">
      <div class="space-y-8 rounded-2xl bg-surface p-6 sm:p-8">
        <template v-for="field in collection.fields" :key="field.key">
          <AdminLocalizedInput
            v-if="field.type === 'localized'"
            :id="fieldId(field.key)"
            :model-value="state[field.key] as { fr: string; en: string }"
            @update:model-value="set(field.key)($event)"
            :label="field.label"
            :help="field.help"
            :required="field.required"
            :max="field.max"
            :long="field.long"
            :markdown="field.markdown"
          />

          <AdminImageField
            v-else-if="field.type === 'image'"
            :id="fieldId(field.key)"
            :model-value="state[field.key] as AdminMedia | null"
            @update:model-value="set(field.key)($event)"
            :label="field.label"
            :help="field.help"
          />

          <AdminGalleryField
            v-else-if="field.type === 'gallery'"
            :id="fieldId(field.key)"
            :model-value="state[field.key] as AdminMedia[]"
            @update:model-value="set(field.key)($event)"
            :label="field.label"
            :help="field.help"
            :max="field.max"
          />

          <AdminIconPicker
            v-else-if="field.type === 'icon'"
            :id="fieldId(field.key)"
            :model-value="state[field.key] as string"
            @update:model-value="set(field.key)($event)"
            :label="field.label"
          />

          <div v-else-if="field.type === 'toggle'" class="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-brume px-5 py-4">
            <div class="min-w-0">
              <p :id="`${fieldId(field.key)}-libelle`" class="font-medium">{{ field.label }}</p>
              <p v-if="field.help" class="mt-0.5 text-sm text-ardoise">{{ field.help }}</p>
            </div>
            <AdminToggle
              :model-value="state[field.key] as boolean"
            @update:model-value="set(field.key)($event)"
              :label="field.label"
              :on="field.on"
              :off="field.off"
            />
          </div>

          <div v-else class="max-w-xl">
            <label :for="fieldId(field.key)" class="block font-medium">
              {{ field.label }}<span v-if="field.required" class="text-ardoise">{{ ' ' + tr('(obligatoire)') }}</span>
            </label>
            <p v-if="field.help" :id="`${fieldId(field.key)}-aide`" class="mt-1 text-sm text-ardoise">{{ field.help }}</p>
            <select
              v-if="field.type === 'select'"
              :id="fieldId(field.key)"
              v-model="state[field.key]"
              :required="field.required"
              class="champ mt-2"
            >
              <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <input
              v-else-if="field.type === 'date'"
              :id="fieldId(field.key)"
              v-model="state[field.key]"
              type="date"
              :aria-describedby="field.help ? `${fieldId(field.key)}-aide` : undefined"
              class="champ mt-2 w-auto"
            />
            <input
              v-else
              :id="fieldId(field.key)"
              v-model.trim="state[field.key]"
              :type="field.type === 'url' ? 'url' : 'text'"
              :required="field.required"
              :maxlength="field.type === 'text' ? field.max : 500"
              :placeholder="'placeholder' in field ? field.placeholder : undefined"
              :pattern="field.type === 'url' ? field.pattern : undefined"
              :aria-describedby="field.help ? `${fieldId(field.key)}-aide` : undefined"
              class="champ mt-2"
            />
          </div>
        </template>

        <div v-if="collection.publicPrefix" class="max-w-xl">
          <label :for="fieldId('slug')" class="block font-medium">{{ tr('Adresse de la page') }}</label>
          <p :id="`${fieldId('slug')}-aide`" class="mt-1 text-sm text-ardoise">
            <template v-if="isNew">{{ tr('Facultatif : laissée vide, elle est créée à partir du titre.') }}</template>
            <template v-else>{{ tr('Minuscules, chiffres et tirets. La changer rend les anciens liens partagés invalides.') }}</template>
          </p>
          <div class="mt-2 flex items-stretch">
            <span class="flex items-center rounded-l-md border border-r-0 border-trait bg-brume px-3 text-[0.9375rem] text-ardoise">
              {{ collection.publicPrefix }}
            </span>
            <input
              :id="fieldId('slug')"
              v-model.trim="state.slug"
              type="text"
              maxlength="80"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              :required="!isNew"
              :aria-describedby="`${fieldId('slug')}-aide`"
              class="champ rounded-l-none"
            />
          </div>
        </div>
      </div>

      <div class="sticky bottom-0 z-10 -mx-5 border-t border-trait bg-brume/95 px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
        <div class="flex flex-wrap items-center gap-3">
          <AppButton type="submit" :disabled="saving" class="disabled:opacity-40">
            {{ saving ? tr('Enregistrement…') : isNew ? tr('Ajouter') : tr('Enregistrer') }}
          </AppButton>
          <p class="text-[0.9375rem]" role="status">
            {{ dirty ? tr('Modifications non enregistrées.') : '' }}
          </p>
          <span class="flex-1" />
          <template v-if="!isNew">
            <template v-if="confirmDelete">
              <span class="text-sm text-ardoise">{{ tr('Supprimer définitivement ?') }}</span>
              <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="remove">{{ tr('Supprimer') }}</button>
              <button type="button" class="font-medium underline underline-offset-4" @click="confirmDelete = false">{{ tr('Annuler') }}</button>
            </template>
            <button
              v-else
              type="button"
              class="text-[0.9375rem] font-medium text-ardoise underline underline-offset-4 hover:text-nuit"
              @click="confirmDelete = true"
            >
              {{ tr('Supprimer') }}
            </button>
          </template>
        </div>
      </div>
    </form>
  </div>
</template>
