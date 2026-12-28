<script setup lang="ts">
import type { AdminMedia, AdminSettings } from '#shared/types/admin';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Paramètres') });

const api = useAdminApi();
const toast = useToast();

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', example: 'https://www.facebook.com/…' },
  { key: 'linkedin', label: 'LinkedIn', example: 'https://www.linkedin.com/company/…' },
  { key: 'instagram', label: 'Instagram', example: 'https://www.instagram.com/…' },
  { key: 'x', label: 'X (Twitter)', example: 'https://x.com/…' },
  { key: 'youtube', label: 'YouTube', example: 'https://www.youtube.com/@…' },
  { key: 'tiktok', label: 'TikTok', example: 'https://www.tiktok.com/@…' },
] as const;

const form = reactive({
  contact: { email: '', phone: '', address: '' },
  whatsapp: { number: '' },
  socials: Object.fromEntries(SOCIALS.map((s) => [s.key, ''])) as Record<(typeof SOCIALS)[number]['key'], string>,
  legal: { notice: { fr: '', en: '' }, privacy: { fr: '', en: '' } },
  notifications: { alertEmail: '', replyTo: '' },
});

const TABS = [
  { key: 'coordonnees', label: tr('Coordonnées') },
  { key: 'logo', label: tr('Logo du site') },
  { key: 'reseaux', label: tr('Réseaux sociaux') },
  { key: 'legal', label: tr('Page légale') },
  { key: 'notifications', label: tr('Notifications') },
] as const;
type Tab = (typeof TABS)[number]['key'];
const route = useRoute();
const router = useRouter();
/** L'onglet ouvert est dans l'adresse (?onglet=…) : un lien peut y mener directement. */
const tab = computed<Tab>({
  get: () => TABS.find((t) => t.key === route.query.onglet)?.key ?? 'coordonnees',
  set: (key) => {
    void router.replace({ query: { ...route.query, onglet: key === 'coordonnees' ? undefined : key } });
  },
});
const tabButtons = ref<HTMLButtonElement[]>([]);
/** Flèches gauche/droite entre les onglets, comme le veut le motif ARIA. */
function onTabKey(event: KeyboardEvent, index: number) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = (index + step + TABS.length) % TABS.length;
  tab.value = TABS[next]!.key;
  tabButtons.value[next]?.focus();
}

/** Textes affichés par le site tant que les champs sont vides. */
const antiBot = Boolean(useRuntimeConfig().public.turnstileSiteKey);
const legalDefaults = computed(() => {
  const context = { ...form.contact, requestPath: '/demande', antiBot };
  return {
    notice: { fr: defaultNotice('fr', context), en: defaultNotice('en', { ...context, requestPath: '/en/request' }) },
    privacy: { fr: defaultPrivacy('fr', context), en: defaultPrivacy('en', { ...context, requestPath: '/en/request' }) },
  };
});
const LEGAL_PARTS = [
  { key: 'notice', label: tr('Mentions légales') },
  { key: 'privacy', label: tr('Confidentialité') },
] as const;

/** Copie le texte par défaut dans le champ, pour le compléter. */
function startFromDefault(key: 'notice' | 'privacy') {
  form.legal[key] = { ...legalDefaults.value[key] };
}

/** Texte vide : retiré, le site affiche son texte par défaut. */
function legalBody() {
  const body: Record<string, { fr: string; en?: string }> = {};
  for (const { key, label } of LEGAL_PARTS) {
    const fr = form.legal[key].fr.trim();
    const en = form.legal[key].en.trim();
    if (!fr && en) throw new Error(tr('{label} : le texte en français est obligatoire.', { label }));
    if (fr) body[key] = en ? { fr, en } : { fr };
  }
  return body;
}
const loaded = ref(false);
const saving = ref(false);
const errors: string[] = [];
/** Logo du site, choisi dans les Images. null : le P de Pariso Tech. */
const logo = ref<AdminMedia | null>(null);
const site = useSiteStore();

onMounted(async () => {
  try {
    const [settings, brand] = await Promise.all([
      api<AdminSettings>('/admin/settings'),
      api<{ logo: AdminMedia | null }>('/admin/brand'),
    ]);
    logo.value = brand.logo;
    Object.assign(form.contact, settings.contact ?? {});
    Object.assign(form.whatsapp, settings.whatsapp ?? {});
    Object.assign(form.socials, settings.socials ?? {});
    Object.assign(form.notifications, settings.notifications ?? {});
    for (const { key } of LEGAL_PARTS) {
      form.legal[key] = { fr: settings.legal?.[key]?.fr ?? '', en: settings.legal?.[key]?.en ?? '' };
    }
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('Les paramètres n’ont pas pu être chargés.')));
  } finally {
    loaded.value = true;
  }
});

/** Champs vides retirés : le site n'affiche alors rien pour eux. */
const filled = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ''));

/** Chaque onglet enregistre seulement ses propres réglages. */
async function put(key: string, body: Record<string, unknown>, label: string) {
  try {
    await api(`/admin/settings/${key}`, { method: 'PUT', body });
  } catch (e) {
    errors.push(`${label} : ${apiErrorMessage(e)}`);
  }
}

async function save() {
  errors.length = 0;
  saving.value = true;
  if (tab.value === 'coordonnees') {
    await Promise.all([
      put('contact', filled(form.contact), tr('Contact')),
      put('whatsapp', filled(form.whatsapp), 'WhatsApp'),
    ]);
  } else if (tab.value === 'logo') {
    const before = errors.length;
    await put('brand', { logo: logo.value?.id ?? null }, tr('Logo du site'));
    // Le back office montre tout de suite le nouveau logo ; le site suit d'ici une minute.
    if (errors.length === before && site.settings) {
      const chosen = logo.value;
      site.settings.logo = chosen
        ? { src: mediaUrl(chosen) ?? '', srcset: '', width: chosen.width, height: chosen.height, alt: '', icon: `/api/uploads/brand-${chosen.id}.png` }
        : null;
    }
  } else if (tab.value === 'reseaux') {
    await put('socials', filled(form.socials), tr('Réseaux sociaux'));
  } else if (tab.value === 'legal') {
    try {
      await put('legal', legalBody(), tr('Page légale'));
    } catch (e) {
      errors.push((e as Error).message);
    }
  } else {
    await put('notifications', filled(form.notifications), tr('Notifications'));
  }
  saving.value = false;
  if (errors.length) errors.forEach((error) => toast.error(error));
  else toast.success(tab.value === 'notifications' ? tr('Réglages enregistrés.') : tr('Enregistré. Le site est à jour d’ici une minute.'));
}
</script>

<template>
  <div>
    <AdminPageHeader :title="tr('Paramètres')" :description="tr('Coordonnées, logo, réseaux sociaux, page légale et e-mails du site.')">
      <template #actions>
        <AppButton to="/" target="_blank" variant="contour">{{ tr('Voir le site') }}</AppButton>
      </template>
    </AdminPageHeader>

    <div role="tablist" :aria-label="tr('Rubriques des paramètres')" class="mb-6 flex gap-1 overflow-x-auto rounded-2xl bg-surface p-1.5">
      <button
        v-for="(t, i) in TABS"
        :id="`onglet-${t.key}`"
        :key="t.key"
        :ref="(el) => { if (el) tabButtons[i] = el as HTMLButtonElement; }"
        type="button"
        role="tab"
        :aria-selected="tab === t.key"
        :aria-controls="`panneau-${t.key}`"
        :tabindex="tab === t.key ? 0 : -1"
        class="shrink-0 rounded-xl px-4 py-2.5 font-medium whitespace-nowrap transition-colors"
        :class="tab === t.key ? 'bg-nuit text-inverse' : 'text-ardoise hover:bg-brume hover:text-nuit'"
        @click="tab = t.key"
        @keydown="onTabKey($event, i)"
      >
        {{ t.label }}
      </button>
    </div>

    <p v-if="!loaded" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <form v-else class="space-y-6" @submit.prevent="save">
      <div v-if="tab === 'logo'" id="panneau-logo" role="tabpanel" aria-labelledby="onglet-logo">
        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-logo">
          <h2 id="titre-logo" class="text-xl">{{ tr('Logo du site') }}</h2>
          <p class="mt-1 max-w-3xl text-[0.9375rem] text-ardoise">
            {{ tr('Affiché pour tout le monde : en-tête et pied de page du site, back office, e-mails et icône de l’onglet. Sans logo, le P de Pariso Tech reste affiché.') }}
          </p>
          <div class="mt-6 flex flex-wrap items-start gap-8">
            <AdminImageField
              id="logo-site"
              v-model="logo"
              :label="tr('Image du logo')"
              :help="tr('Carrée de préférence, au moins 256 × 256 px. Choisie dans les Images.')"
              fallback="/favicon.svg"
            />
            <div class="min-w-0">
              <p class="font-medium">{{ tr('Aperçu') }}</p>
              <div class="mt-3 flex flex-wrap gap-3">
                <span class="rounded-xl border border-trait bg-surface px-4 py-3" data-apercu="clair">
                  <AppLogo :preview="logo ? mediaUrl(logo) : null" />
                </span>
                <span class="rounded-xl bg-[#0A1A33] px-4 py-3" data-apercu="sombre">
                  <AppLogo tone="light" :preview="logo ? mediaUrl(logo) : null" />
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div v-if="tab === 'coordonnees'" id="panneau-coordonnees" role="tabpanel" aria-labelledby="onglet-coordonnees" class="space-y-6">
        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-contact">
          <h2 id="titre-contact" class="text-xl">{{ tr('Contact') }}</h2>
          <div class="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div>
              <label for="contact-email" class="block font-medium">{{ tr('E-mail') }}</label>
              <input id="contact-email" v-model.trim="form.contact.email" type="email" autocomplete="off" maxlength="200" class="champ mt-2" />
            </div>
            <div>
              <label for="contact-tel" class="block font-medium">{{ tr('Téléphone') }}</label>
              <input
                id="contact-tel"
                v-model.trim="form.contact.phone"
                type="tel"
                autocomplete="off"
                maxlength="30"
                placeholder="+224 620 00 00 00"
                class="champ mt-2"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="contact-adresse" class="block font-medium">{{ tr('Adresse') }}</label>
              <textarea id="contact-adresse" v-model="form.contact.address" rows="2" maxlength="300" class="champ mt-2 py-3" />
            </div>
          </div>
        </section>

        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-whatsapp">
          <h2 id="titre-whatsapp" class="text-xl">WhatsApp</h2>
          <div class="mt-5 max-w-sm">
            <label for="whatsapp-numero" class="block font-medium">{{ tr('Numéro') }}</label>
            <p id="whatsapp-aide" class="mt-1 text-sm text-ardoise">
              {{ tr('Au format international, sans espaces. Utilisé pour le bouton WhatsApp du site.') }}
            </p>
            <input
              id="whatsapp-numero"
              v-model.trim="form.whatsapp.number"
              type="tel"
              autocomplete="off"
              pattern="\+[1-9][0-9]{7,14}"
              placeholder="+224620000000"
              aria-describedby="whatsapp-aide"
              class="champ mt-2"
            />
          </div>
        </section>

      </div>
      <div v-if="tab === 'reseaux'" id="panneau-reseaux" role="tabpanel" aria-labelledby="onglet-reseaux" class="space-y-6">
        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-reseaux">
          <h2 id="titre-reseaux" class="text-xl">{{ tr('Réseaux sociaux') }}</h2>
          <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('L’adresse complète de chaque page, en https.') }}</p>
          <div class="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div v-for="social in SOCIALS" :key="social.key">
              <label :for="`reseau-${social.key}`" class="block font-medium">{{ social.label }}</label>
              <input
                :id="`reseau-${social.key}`"
                v-model.trim="form.socials[social.key]"
                type="url"
                maxlength="500"
                :placeholder="social.example"
                class="champ mt-2"
              />
            </div>
          </div>
        </section>

      </div>
      <div v-if="tab === 'legal'" id="panneau-legal" role="tabpanel" aria-labelledby="onglet-legal" class="space-y-6">
        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-legal">
          <h2 id="titre-legal" class="text-xl">{{ tr('Mentions légales et confidentialité') }}</h2>
          <p class="mt-1 max-w-3xl text-[0.9375rem] text-ardoise">
            {{ tr('Affichées sur la page « Mentions légales et confidentialité », liée depuis le pied de page et les formulaires. Tant qu’un champ est vide, le site affiche le texte grisé, rédigé à partir de ce que le site fait vraiment. Complétez-le avec les informations de votre entreprise (raison sociale, numéro d’immatriculation, hébergeur).') }}
          </p>
          <div class="mt-6 space-y-10">
            <div v-for="part in LEGAL_PARTS" :key="part.key">
              <AdminLocalizedInput
                :id="`legal-${part.key}`"
                v-model="form.legal[part.key]"
                :label="part.label"
                long
                markdown
                :max="100000"
                :placeholders="legalDefaults[part.key]"
              />
              <button
                v-if="!form.legal[part.key].fr.trim()"
                type="button"
                class="mt-3 text-[0.9375rem] font-medium underline underline-offset-4"
                @click="startFromDefault(part.key)"
              >
                {{ tr('Partir du texte par défaut pour le compléter') }}
              </button>
            </div>
          </div>
        </section>

      </div>
      <div v-if="tab === 'notifications'" id="panneau-notifications" role="tabpanel" aria-labelledby="onglet-notifications" class="space-y-6">
        <section class="rounded-2xl bg-surface p-6 sm:p-8" aria-labelledby="titre-notifications">
          <h2 id="titre-notifications" class="text-xl">{{ tr('E-mails envoyés par le site') }}</h2>
          <p class="mt-1 max-w-3xl text-[0.9375rem] text-ardoise">
            {{ tr('Ces adresses ne sont jamais affichées sur le site.') }}
          </p>
          <div class="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div>
              <label for="notif-alerte" class="block font-medium">{{ tr('Recevoir les nouvelles demandes') }}</label>
              <p id="notif-alerte-aide" class="mt-1 text-sm text-ardoise">
                {{ tr('Un e-mail part ici à chaque demande de devis ou de rendez-vous. Vide : l’adresse prévue à l’installation.') }}
              </p>
              <input
                id="notif-alerte"
                v-model.trim="form.notifications.alertEmail"
                type="email"
                autocomplete="off"
                maxlength="254"
                aria-describedby="notif-alerte-aide"
                class="champ mt-2"
              />
            </div>
            <div>
              <label for="notif-reponse" class="block font-medium">{{ tr('Adresse de réponse des clients') }}</label>
              <p id="notif-reponse-aide" class="mt-1 text-sm text-ardoise">
                {{ tr('Quand un client répond à l’accusé de réception, sa réponse arrive ici. Vide : elle part vers l’expéditeur.') }}
              </p>
              <input
                id="notif-reponse"
                v-model.trim="form.notifications.replyTo"
                type="email"
                autocomplete="off"
                maxlength="254"
                aria-describedby="notif-reponse-aide"
                class="champ mt-2"
              />
            </div>
          </div>
        </section>
      </div>

      <div class="flex flex-wrap items-center gap-4">
        <AppButton type="submit" :disabled="saving" class="disabled:opacity-40">
          {{ saving ? tr('Enregistrement…') : tr('Enregistrer') }}
        </AppButton>
        <AppButton v-if="tab === 'legal'" to="/confidentialite" target="_blank" variant="contour">{{ tr('Voir la page légale') }}</AppButton>
      </div>
    </form>
  </div>
</template>
