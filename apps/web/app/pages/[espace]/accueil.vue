<script setup lang="ts">
import type { AdminHomeImages, AdminHomeSection, AdminMedia, AdminSettings, Localized } from '#shared/types/admin';
import type { HomeSectionKey } from '#shared/types/site';
import { ArrowDown, ArrowUp, ExternalLink } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Page d’accueil' });

const api = useAdminApi();
const base = useAdminBase();
const { t } = useI18n();
const nuxtApp = useNuxtApp();

type BlockKey = Exclude<HomeSectionKey, 'hero'>;

/** Ce que montre chaque bloc, et où le modifier. */
const BLOCKS: Record<BlockKey, { shows: string; manage: string; path: string }> = {
  key_figures: { shows: 'Les chiffres clés.', manage: 'Modifier les chiffres clés', path: 'contenus/chiffres-cles' },
  products: { shows: 'Les plateformes et applications.', manage: 'Modifier les plateformes', path: 'contenus/plateformes' },
  services: { shows: 'Les services.', manage: 'Modifier les services', path: 'contenus/services' },
  process: {
    shows: 'Les quatre étapes de travail (textes fixes) et une photo.',
    manage: 'Changer la photo',
    path: '#titre-photos',
  },
  projects: { shows: 'Les réalisations.', manage: 'Modifier les réalisations', path: 'contenus/realisations' },
  team: {
    shows: 'Une photo de l’équipe et trois engagements. Le titre et la phrase se changent ici.',
    manage: 'Changer la photo',
    path: '#titre-photos',
  },
  testimonials: { shows: 'Les témoignages.', manage: 'Modifier les témoignages', path: 'contenus/temoignages' },
  reviews: {
    shows: 'Les avis publiés et le formulaire pour en laisser un. Toujours affiché, même sans avis.',
    manage: 'Modérer les avis',
    path: 'avis',
  },
  partners: { shows: 'Les logos des partenaires.', manage: 'Modifier les partenaires', path: 'contenus/partenaires' },
  values: { shows: 'Les valeurs.', manage: 'Modifier les valeurs', path: 'contenus/valeurs' },
  posts: { shows: 'Les trois derniers articles publiés.', manage: 'Modifier les actualités', path: 'contenus/actualites' },
  faq: { shows: 'Les questions fréquentes.', manage: 'Modifier les questions', path: 'contenus/faq' },
};

const defaultTitle = (key: BlockKey, locale: 'fr' | 'en') => t(`sections.${key}`, {}, { locale });
const toForm = (value: Localized | null | undefined) => ({ fr: value?.fr ?? '', en: value?.en ?? '' });
const fromForm = (value: { fr: string; en: string }) =>
  value.fr.trim() ? (value.en.trim() ? { fr: value.fr.trim(), en: value.en.trim() } : { fr: value.fr.trim() }) : null;

// ── Bandeau ──
const hero = reactive({ headline: { fr: '', en: '' }, subheadline: { fr: '', en: '' } });
const heroMessage = ref('');
const heroError = ref('');
const heroSaving = ref(false);

// ── Photos ──
const PHOTO_SLOTS = [
  { slot: 'hero', label: 'Photo du bandeau', help: 'À droite du grand titre. Recadrée automatiquement : gardez le sujet au centre.' },
  { slot: 'process', label: 'Photo « Comment nous travaillons »', help: 'À côté des quatre étapes. Format portrait conseillé.' },
  { slot: 'team', label: 'Photo de l’équipe', help: 'Dans le bloc équipe. Format paysage conseillé.' },
] as const;
const photos = reactive<Record<keyof AdminHomeImages, AdminMedia | null>>({ hero: null, process: null, team: null });
const photosMessage = ref('');
const photosError = ref('');
const photosSaving = ref(false);

async function savePhotos() {
  photosMessage.value = '';
  photosError.value = '';
  photosSaving.value = true;
  try {
    await api('/admin/settings/home_images', {
      method: 'PUT',
      body: { hero: photos.hero?.id ?? null, process: photos.process?.id ?? null, team: photos.team?.id ?? null },
    });
    photosMessage.value = 'Photos enregistrées. Le site est à jour d’ici une minute.';
  } catch (e) {
    photosError.value = apiErrorMessage(e);
  } finally {
    photosSaving.value = false;
  }
}

/** Lien « Modifier » d'un bloc : une page du back office, ou un endroit de cette page. */
const manageLink = (path: string) => (path.startsWith('#') ? { hash: path } : `${base.value}/${path}`);

// ── Blocs ──
const sections = ref<AdminHomeSection[]>([]);
const blocks = computed(() => sections.value.filter((s): s is AdminHomeSection & { key: BlockKey } => s.key !== 'hero'));
const titles = reactive<Record<string, { title: { fr: string; en: string }; subtitle: { fr: string; en: string } }>>({});
const editing = ref<string | null>(null);
const blockMessage = ref('');
const blockError = ref('');
const busy = ref(false);
const loaded = ref(false);

async function load() {
  try {
    // Textes par défaut en anglais : le back office ne charge que le français.
    await nuxtApp.$i18n.loadLocaleMessages('en');
    const [list, settings, images] = await Promise.all([
      api<AdminHomeSection[]>('/admin/home-sections'),
      api<AdminSettings>('/admin/settings'),
      api<AdminHomeImages>('/admin/home-images'),
    ]);
    Object.assign(photos, images);
    sections.value = list;
    for (const s of list) titles[s.key] = { title: toForm(s.title), subtitle: toForm(s.subtitle) };
    // Sans réglage enregistré, le site affiche ses textes par défaut : on part de ceux-là.
    Object.assign(hero.headline, settings.hero?.headline ? toForm(settings.hero.headline) : {
      fr: t('home.heroHeadline', {}, { locale: 'fr' }),
      en: t('home.heroHeadline', {}, { locale: 'en' }),
    });
    Object.assign(hero.subheadline, settings.hero ? toForm(settings.hero.subheadline) : {
      fr: t('home.heroSubheadline', {}, { locale: 'fr' }),
      en: t('home.heroSubheadline', {}, { locale: 'en' }),
    });
  } catch (e) {
    blockError.value = apiErrorMessage(e, 'La page d’accueil n’a pas pu être chargée.');
  } finally {
    loaded.value = true;
  }
}
onMounted(load);

async function saveHero() {
  heroMessage.value = '';
  heroError.value = '';
  heroSaving.value = true;
  try {
    const subheadline = fromForm(hero.subheadline);
    await api('/admin/settings/hero', {
      method: 'PUT',
      body: { headline: fromForm(hero.headline), ...(subheadline ? { subheadline } : {}) },
    });
    heroMessage.value = 'Bandeau enregistré. Le site est à jour d’ici une minute.';
  } catch (e) {
    heroError.value = apiErrorMessage(e);
  } finally {
    heroSaving.value = false;
  }
}

function sayBlock(text: string, failed = false) {
  blockMessage.value = failed ? '' : text;
  blockError.value = failed ? text : '';
}

async function setVisible(section: AdminHomeSection & { key: BlockKey }, visible: boolean) {
  section.isVisible = visible;
  try {
    await api(`/admin/home-sections/${section.key}`, { method: 'PATCH', body: { isVisible: visible } });
    sayBlock(`Bloc « ${defaultTitle(section.key, 'fr')} » ${visible ? 'affiché' : 'masqué'}.`);
  } catch (e) {
    section.isVisible = !visible;
    sayBlock(apiErrorMessage(e), true);
  }
}

async function move(index: number, step: -1 | 1) {
  const order = blocks.value.map((s) => s.key);
  const [key] = order.splice(index, 1);
  order.splice(index + step, 0, key!);
  const previous = sections.value;
  // Le bandeau reste en tête : il ne fait pas partie des blocs déplaçables.
  const keys: HomeSectionKey[] = ['hero', ...order];
  sections.value = keys.map((k) => previous.find((s) => s.key === k)!).filter(Boolean);
  busy.value = true;
  try {
    await api('/admin/home-sections/order', { method: 'PUT', body: { keys } });
    sayBlock(`« ${defaultTitle(key as BlockKey, 'fr')} » placé en position ${index + step + 1} sur ${order.length}.`);
  } catch (e) {
    sections.value = previous;
    sayBlock(apiErrorMessage(e, 'L’ordre n’a pas pu être enregistré.'), true);
  } finally {
    busy.value = false;
  }
}

async function saveTitles(section: AdminHomeSection & { key: BlockKey }) {
  const form = titles[section.key]!;
  try {
    const saved = await api<AdminHomeSection>(`/admin/home-sections/${section.key}`, {
      method: 'PATCH',
      body: { title: fromForm(form.title), subtitle: fromForm(form.subtitle) },
    });
    Object.assign(section, saved);
    editing.value = null;
    sayBlock(`Titre du bloc « ${defaultTitle(section.key, 'fr')} » enregistré.`);
  } catch (e) {
    sayBlock(apiErrorMessage(e), true);
  }
}

function cancelTitles(section: AdminHomeSection) {
  titles[section.key] = { title: toForm(section.title), subtitle: toForm(section.subtitle) };
  editing.value = null;
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Page d’accueil"
      description="Le texte du bandeau, les photos, puis l’ordre et l’affichage des blocs. Le site est à jour d’ici une minute."
    >
      <template #actions>
        <a href="/" target="_blank" rel="noopener" class="inline-flex h-11 items-center gap-2 font-medium underline underline-offset-4">
          <ExternalLink class="size-5" aria-hidden="true" />
          Voir l’accueil<span class="sr-only"> (nouvel onglet)</span>
        </a>
      </template>
    </AdminPageHeader>

    <p v-if="!loaded" class="text-ardoise" role="status">Chargement…</p>

    <template v-else>
      <section class="mb-10 rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-bandeau">
        <h2 id="titre-bandeau" class="text-xl">Bandeau</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">Le grand titre en haut de l’accueil, et la phrase dessous.</p>
        <form class="mt-6 space-y-6" @submit.prevent="saveHero">
          <AdminLocalizedInput id="bandeau-titre" v-model="hero.headline" label="Titre" required :max="160" />
          <AdminLocalizedInput id="bandeau-phrase" v-model="hero.subheadline" label="Phrase d’accompagnement" :max="300" long />
          <div class="flex flex-wrap items-center gap-4">
            <AppButton type="submit" :disabled="heroSaving" class="disabled:opacity-40">
              {{ heroSaving ? 'Enregistrement…' : 'Enregistrer le bandeau' }}
            </AppButton>
            <p v-if="heroError" role="alert" class="font-medium text-erreur">{{ heroError }}</p>
            <p v-else class="text-[0.9375rem]" role="status">{{ heroMessage }}</p>
          </div>
        </form>
      </section>

      <section class="mb-10 rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-photos">
        <h2 id="titre-photos" class="scroll-mt-24 text-xl">Photos de l’accueil</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          Choisies dans les Images. Sans photo choisie, le site affiche sa photo par défaut.
          Pensez à décrire chaque photo dans les Images (texte lu aux personnes malvoyantes).
        </p>
        <form class="mt-6 space-y-8" @submit.prevent="savePhotos">
          <div class="grid gap-8 md:grid-cols-3">
            <AdminImageField
              v-for="field in PHOTO_SLOTS"
              :id="`photo-${field.slot}`"
              :key="field.slot"
              v-model="photos[field.slot]"
              :label="field.label"
              :help="field.help"
              :fallback="homePhoto(field.slot, null, '').src"
            />
          </div>
          <div class="flex flex-wrap items-center gap-4">
            <AppButton type="submit" :disabled="photosSaving" class="disabled:opacity-40">
              {{ photosSaving ? 'Enregistrement…' : 'Enregistrer les photos' }}
            </AppButton>
            <p v-if="photosError" role="alert" class="font-medium text-erreur">{{ photosError }}</p>
            <p v-else class="text-[0.9375rem]" role="status">{{ photosMessage }}</p>
          </div>
        </form>
      </section>

      <section aria-labelledby="titre-blocs">
        <h2 id="titre-blocs" class="text-2xl">Blocs, dans l’ordre de la page</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">Un bloc affiché mais vide n’apparaît pas sur le site.</p>
        <p v-if="blockError" role="alert" class="mt-3 font-medium text-erreur">{{ blockError }}</p>
        <p class="mt-3 min-h-6 text-[0.9375rem]" role="status">{{ blockMessage }}</p>

        <ol class="mt-3 divide-y divide-trait rounded-2xl bg-white">
          <li v-for="(section, index) in blocks" :key="section.key" class="px-5 py-4">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brume text-sm font-semibold tabular-nums">
                {{ index + 1 }}
              </span>
              <div class="min-w-0 flex-1 basis-60">
                <p class="font-semibold">{{ section.title?.fr || defaultTitle(section.key, 'fr') }}</p>
                <p class="mt-0.5 text-[0.9375rem] text-ardoise">
                  {{ BLOCKS[section.key].shows }}
                  <NuxtLink :to="manageLink(BLOCKS[section.key].path)" class="font-medium text-nuit underline underline-offset-4">
                    {{ BLOCKS[section.key].manage }}
                  </NuxtLink>
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                <AdminToggle
                  :model-value="section.isVisible"
                  :label="`Afficher le bloc ${defaultTitle(section.key, 'fr')}`"
                  on="Affiché"
                  off="Masqué"
                  class="w-28"
                  @update:model-value="(v) => setVisible(section, v)"
                />
                <span class="flex">
                  <button
                    type="button"
                    class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                    :disabled="index === 0 || busy"
                    @click="move(index, -1)"
                  >
                    <ArrowUp class="size-5" aria-hidden="true" />
                    <span class="sr-only">Monter le bloc {{ defaultTitle(section.key, 'fr') }}</span>
                  </button>
                  <button
                    type="button"
                    class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                    :disabled="index === blocks.length - 1 || busy"
                    @click="move(index, 1)"
                  >
                    <ArrowDown class="size-5" aria-hidden="true" />
                    <span class="sr-only">Descendre le bloc {{ defaultTitle(section.key, 'fr') }}</span>
                  </button>
                </span>
                <button
                  type="button"
                  class="text-[0.9375rem] font-medium underline underline-offset-4"
                  :aria-expanded="editing === section.key"
                  :aria-controls="`titres-${section.key}`"
                  @click="editing === section.key ? cancelTitles(section) : (editing = section.key)"
                >
                  Titre<span class="sr-only"> du bloc {{ defaultTitle(section.key, 'fr') }}</span>
                </button>
              </div>
            </div>

            <form
              v-if="editing === section.key"
              :id="`titres-${section.key}`"
              class="mt-5 space-y-5 rounded-xl bg-brume p-5"
              @submit.prevent="saveTitles(section)"
            >
              <AdminLocalizedInput
                :id="`bloc-${section.key}-titre`"
                v-model="titles[section.key]!.title"
                label="Titre du bloc"
                help="Laissé vide : le titre par défaut, affiché en gris. Un titre français sans traduction s’affiche aussi sur le site anglais."
                :max="120"
                :placeholders="{ fr: defaultTitle(section.key, 'fr'), en: defaultTitle(section.key, 'en') }"
              />
              <AdminLocalizedInput
                :id="`bloc-${section.key}-sous-titre`"
                v-model="titles[section.key]!.subtitle"
                label="Phrase sous le titre"
                help="Facultative."
                :max="300"
              />
              <div class="flex flex-wrap gap-3">
                <AppButton type="submit">Enregistrer le titre</AppButton>
                <AppButton variant="contour" @click="cancelTitles(section)">Annuler</AppButton>
              </div>
            </form>
          </li>
        </ol>
      </section>
    </template>
  </div>
</template>
