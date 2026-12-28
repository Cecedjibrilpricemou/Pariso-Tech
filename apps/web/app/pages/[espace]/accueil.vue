<script setup lang="ts">
import type { AdminHomeSection, AdminSettings, Localized } from '#shared/types/admin';
import type { HomeSectionKey } from '#shared/types/site';
import { ArrowDown, ArrowUp, ExternalLink } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Page d’accueil') });

const api = useAdminApi();
const toast = useToast();
const base = useAdminBase();
const { t } = useI18n();
const nuxtApp = useNuxtApp();

type BlockKey = Exclude<HomeSectionKey, 'hero'>;

/** Ce que montre chaque bloc, et où le modifier. */
const BLOCKS: Record<BlockKey, { shows: string; manage: string; path: string }> = {
  key_figures: { shows: tr('Les chiffres clés.'), manage: tr('Modifier les chiffres clés'), path: 'contenus/chiffres-cles' },
  products: { shows: tr('Les plateformes et applications.'), manage: tr('Modifier les plateformes'), path: 'contenus/plateformes' },
  services: { shows: tr('Les services.'), manage: tr('Modifier les services'), path: 'contenus/services' },
  process: {
    shows: tr('Les quatre étapes de travail (textes fixes) et une photo.'),
    manage: tr('Changer la photo'),
    path: '#titre-photos',
  },
  projects: { shows: tr('Les réalisations.'), manage: tr('Modifier les réalisations'), path: 'contenus/realisations' },
  team: {
    shows: tr('Une photo de l’équipe et trois engagements. Le titre et la phrase se changent ici.'),
    manage: tr('Changer la photo'),
    path: '#titre-photos',
  },
  testimonials: { shows: tr('Les témoignages.'), manage: tr('Modifier les témoignages'), path: 'contenus/temoignages' },
  reviews: {
    shows: tr('Les avis publiés et le formulaire pour en laisser un. Toujours affiché, même sans avis.'),
    manage: tr('Modérer les avis'),
    path: 'avis',
  },
  partners: { shows: tr('Les logos des partenaires.'), manage: tr('Modifier les partenaires'), path: 'contenus/partenaires' },
  values: { shows: tr('Les valeurs.'), manage: tr('Modifier les valeurs'), path: 'contenus/valeurs' },
  posts: { shows: tr('Les trois derniers articles publiés.'), manage: tr('Modifier les actualités'), path: 'contenus/actualites' },
  faq: { shows: tr('Les questions fréquentes.'), manage: tr('Modifier les questions'), path: 'contenus/faq' },
  contact: {
    shows: tr('Le formulaire « Écrivez-nous ». Les messages arrivent par e-mail et dans Messages.'),
    manage: tr('Lire les messages'),
    path: 'messages',
  },
};

/** Noms des blocs dans la langue du back office. */
const blockLang = computed(() => boLang.value);
const defaultTitle = (key: BlockKey, locale: 'fr' | 'en') => t(`sections.${key}`, {}, { locale });
const toForm = (value: Localized | null | undefined) => ({ fr: value?.fr ?? '', en: value?.en ?? '' });
const fromForm = (value: { fr: string; en: string }) =>
  value.fr.trim() ? (value.en.trim() ? { fr: value.fr.trim(), en: value.en.trim() } : { fr: value.fr.trim() }) : null;

// ── Bandeau ──
const hero = reactive({ headline: { fr: '', en: '' }, subheadline: { fr: '', en: '' } });
const heroSaving = ref(false);

// ── Photos ──
const PHOTO_SLOTS = [
  { slot: 'hero', label: tr('Photo du bandeau'), help: tr('À droite du grand titre. Recadrée automatiquement : gardez le sujet au centre.') },
  { slot: 'process', label: tr('Photo « Comment nous travaillons »'), help: tr('À côté des quatre étapes. Format portrait conseillé.') },
  { slot: 'team', label: tr('Photo de l’équipe'), help: tr('Dans le bloc équipe. Format paysage conseillé.') },
] as const;
/** Lien « Modifier » d'un bloc : une page du back office, ou un endroit de cette page. */
const manageLink = (path: string) => (path.startsWith('#') ? { hash: path } : `${base.value}/${path}`);

// ── Blocs ──
const sections = ref<AdminHomeSection[]>([]);
const blocks = computed(() => sections.value.filter((s): s is AdminHomeSection & { key: BlockKey } => s.key !== 'hero'));
const titles = reactive<Record<string, { title: { fr: string; en: string }; subtitle: { fr: string; en: string } }>>({});
const editing = ref<string | null>(null);
const busy = ref(false);
const loaded = ref(false);

async function load() {
  try {
    // Textes par défaut en anglais : le back office ne charge que le français.
    await nuxtApp.$i18n.loadLocaleMessages('en');
    const [list, settings] = await Promise.all([
      api<AdminHomeSection[]>('/admin/home-sections'),
      api<AdminSettings>('/admin/settings'),
    ]);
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
    toast.error(apiErrorMessage(e, tr('La page d’accueil n’a pas pu être chargée.')));
  } finally {
    loaded.value = true;
  }
}
onMounted(load);

async function saveHero() {
  heroSaving.value = true;
  try {
    const subheadline = fromForm(hero.subheadline);
    await api('/admin/settings/hero', {
      method: 'PUT',
      body: { headline: fromForm(hero.headline), ...(subheadline ? { subheadline } : {}) },
    });
    toast.success(tr('Bandeau enregistré. Le site est à jour d’ici une minute.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    heroSaving.value = false;
  }
}

function sayBlock(text: string, failed = false) {
  if (failed) toast.error(text);
  else toast.success(text);
}

async function setVisible(section: AdminHomeSection & { key: BlockKey }, visible: boolean) {
  section.isVisible = visible;
  try {
    await api(`/admin/home-sections/${section.key}`, { method: 'PATCH', body: { isVisible: visible } });
    const name = defaultTitle(section.key, boLang.value);
    sayBlock(visible ? tr('Bloc « {name} » affiché.', { name }) : tr('Bloc « {name} » masqué.', { name }));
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
    sayBlock(tr('« {name} » placé en position {position} sur {total}.', { name: defaultTitle(key as BlockKey, boLang.value), position: index + step + 1, total: order.length }));
  } catch (e) {
    sections.value = previous;
    sayBlock(apiErrorMessage(e, tr('L’ordre n’a pas pu être enregistré.')), true);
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
    sayBlock(tr('Titre du bloc « {name} » enregistré.', { name: defaultTitle(section.key, boLang.value) }));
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
      :title="tr('Page d’accueil')"
      :description="tr('Le texte du bandeau, les photos, puis l’ordre et l’affichage des blocs. Le site est à jour d’ici une minute.')"
    >
      <template #actions>
        <a href="/" target="_blank" rel="noopener" class="inline-flex h-11 items-center gap-2 font-medium underline underline-offset-4">
          <ExternalLink class="size-5" aria-hidden="true" />
          {{ tr('Voir l’accueil') }}<span class="sr-only">{{ ' ' + tr('(nouvel onglet)') }}</span>
        </a>
      </template>
    </AdminPageHeader>

    <p v-if="!loaded" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <template v-else>
      <section class="mb-10 rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-bandeau">
        <h2 id="titre-bandeau" class="text-xl">{{ tr('Bandeau') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('Le grand titre en haut de l’accueil, et la phrase dessous.') }}</p>
        <form class="mt-6 space-y-6" @submit.prevent="saveHero">
          <AdminLocalizedInput id="bandeau-titre" v-model="hero.headline" :label="tr('Titre')" required :max="160" />
          <AdminLocalizedInput id="bandeau-phrase" v-model="hero.subheadline" :label="tr('Phrase d’accompagnement')" :max="300" long />
          <div class="flex flex-wrap items-center gap-4">
            <AppButton type="submit" :disabled="heroSaving" class="disabled:opacity-40">
              {{ heroSaving ? tr('Enregistrement…') : tr('Enregistrer le bandeau') }}
            </AppButton>
          </div>
        </form>
      </section>

      <AdminPhotoSlots
        id="titre-photos"
        class="mb-10"
        :title="tr('Photos de l’accueil')"
        setting="home_images"
        source="/admin/home-images"
        :slots="PHOTO_SLOTS"
      />

      <section aria-labelledby="titre-blocs">
        <h2 id="titre-blocs" class="text-2xl">{{ tr('Blocs, dans l’ordre de la page') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('Un bloc affiché mais vide n’apparaît pas sur le site.') }}</p>

        <ol class="mt-3 divide-y divide-trait rounded-2xl bg-surface">
          <li v-for="(section, index) in blocks" :key="section.key" class="px-5 py-4">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brume text-sm font-semibold tabular-nums">
                {{ index + 1 }}
              </span>
              <div class="min-w-0 flex-1 basis-60">
                <p class="font-semibold">{{ section.title?.fr || defaultTitle(section.key, blockLang) }}</p>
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
                  :label="tr('Afficher le bloc {name}', { name: defaultTitle(section.key, blockLang) })"
                  :on="tr('Affiché')"
                  :off="tr('Masqué')"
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
                    <span class="sr-only">{{ tr('Monter le bloc {name}', { name: defaultTitle(section.key, blockLang) }) }}</span>
                  </button>
                  <button
                    type="button"
                    class="grid size-10 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit disabled:opacity-30"
                    :disabled="index === blocks.length - 1 || busy"
                    @click="move(index, 1)"
                  >
                    <ArrowDown class="size-5" aria-hidden="true" />
                    <span class="sr-only">{{ tr('Descendre le bloc {name}', { name: defaultTitle(section.key, blockLang) }) }}</span>
                  </button>
                </span>
                <button
                  type="button"
                  class="text-[0.9375rem] font-medium underline underline-offset-4"
                  :aria-expanded="editing === section.key"
                  :aria-controls="`titres-${section.key}`"
                  @click="editing === section.key ? cancelTitles(section) : (editing = section.key)"
                >
                  {{ tr('Titre') }}<span class="sr-only">{{ ' ' + tr('du bloc {name}', { name: defaultTitle(section.key, blockLang) }) }}</span>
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
                :label="tr('Titre du bloc')"
                :help="tr('Laissé vide : le titre par défaut, affiché en gris. Un titre français sans traduction s’affiche aussi sur le site anglais.')"
                :max="120"
                :placeholders="{ fr: defaultTitle(section.key, 'fr'), en: defaultTitle(section.key, 'en') }"
              />
              <AdminLocalizedInput
                :id="`bloc-${section.key}-sous-titre`"
                v-model="titles[section.key]!.subtitle"
                :label="tr('Phrase sous le titre')"
                :help="tr('Facultative.')"
                :max="300"
              />
              <div class="flex flex-wrap gap-3">
                <AppButton type="submit">{{ tr('Enregistrer le titre') }}</AppButton>
                <AppButton variant="contour" @click="cancelTitles(section)">{{ tr('Annuler') }}</AppButton>
              </div>
            </form>
          </li>
        </ol>
      </section>
    </template>
  </div>
</template>
