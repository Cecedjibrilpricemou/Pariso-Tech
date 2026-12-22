<script setup lang="ts">
import type { AdminSettings } from '#shared/types/admin';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Coordonnées' });

const api = useAdminApi();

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
});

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
  { key: 'notice', label: 'Mentions légales' },
  { key: 'privacy', label: 'Confidentialité' },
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
    if (!fr && en) throw new Error(`${label} : le texte en français est obligatoire.`);
    if (fr) body[key] = en ? { fr, en } : { fr };
  }
  return body;
}
const loaded = ref(false);
const saving = ref(false);
const message = ref('');
const errors = ref<string[]>([]);

onMounted(async () => {
  try {
    const settings = await api<AdminSettings>('/admin/settings');
    Object.assign(form.contact, settings.contact ?? {});
    Object.assign(form.whatsapp, settings.whatsapp ?? {});
    Object.assign(form.socials, settings.socials ?? {});
    for (const { key } of LEGAL_PARTS) {
      form.legal[key] = { fr: settings.legal?.[key]?.fr ?? '', en: settings.legal?.[key]?.en ?? '' };
    }
  } catch (e) {
    errors.value = [apiErrorMessage(e, 'Les coordonnées n’ont pas pu être chargées.')];
  } finally {
    loaded.value = true;
  }
});

/** Champs vides retirés : le site n'affiche alors rien pour eux. */
const filled = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ''));

const PARTS = { contact: 'Coordonnées', whatsapp: 'WhatsApp', socials: 'Réseaux sociaux' } as const;

async function save() {
  message.value = '';
  errors.value = [];
  saving.value = true;
  let legal: ReturnType<typeof legalBody> | null = null;
  try {
    legal = legalBody();
  } catch (e) {
    errors.value.push((e as Error).message);
  }
  const keys = Object.keys(PARTS) as (keyof typeof PARTS)[];
  const results = await Promise.allSettled([
    ...keys.map((key) => api(`/admin/settings/${key}`, { method: 'PUT', body: filled(form[key]) })),
    legal ? api('/admin/settings/legal', { method: 'PUT', body: legal }) : Promise.resolve(),
  ]);
  saving.value = false;
  results.forEach((result, i) => {
    const part = keys[i] ? PARTS[keys[i]] : 'Mentions légales et confidentialité';
    if (result.status === 'rejected') errors.value.push(`${part} : ${apiErrorMessage(result.reason)}`);
  });
  if (!errors.value.length) message.value = 'Enregistré. Le site est à jour d’ici une minute.';
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Coordonnées"
      description="Affichées dans le pied de page de chaque page du site. Un champ vide n’est pas affiché."
    >
      <template #actions>
        <AppButton to="/confidentialite" target="_blank" variant="contour">Voir la page légale</AppButton>
      </template>
    </AdminPageHeader>

    <p v-if="!loaded" class="text-ardoise" role="status">Chargement…</p>

    <form v-else class="space-y-6" @submit.prevent="save">
      <section class="rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-contact">
        <h2 id="titre-contact" class="text-xl">Contact</h2>
        <div class="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2">
          <div>
            <label for="contact-email" class="block font-medium">E-mail</label>
            <input id="contact-email" v-model.trim="form.contact.email" type="email" autocomplete="off" maxlength="200" class="champ mt-2" />
          </div>
          <div>
            <label for="contact-tel" class="block font-medium">Téléphone</label>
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
            <label for="contact-adresse" class="block font-medium">Adresse</label>
            <textarea id="contact-adresse" v-model="form.contact.address" rows="2" maxlength="300" class="champ mt-2 py-3" />
          </div>
        </div>
      </section>

      <section class="rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-whatsapp">
        <h2 id="titre-whatsapp" class="text-xl">WhatsApp</h2>
        <div class="mt-5 max-w-sm">
          <label for="whatsapp-numero" class="block font-medium">Numéro</label>
          <p id="whatsapp-aide" class="mt-1 text-sm text-ardoise">
            Au format international, sans espaces. Utilisé pour le bouton WhatsApp du site.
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

      <section class="rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-reseaux">
        <h2 id="titre-reseaux" class="text-xl">Réseaux sociaux</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">L’adresse complète de chaque page, en https.</p>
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

      <section class="rounded-2xl bg-white p-6 sm:p-8" aria-labelledby="titre-legal">
        <h2 id="titre-legal" class="text-xl">Mentions légales et confidentialité</h2>
        <p class="mt-1 max-w-3xl text-[0.9375rem] text-ardoise">
          Affichées sur la page « Mentions légales et confidentialité », liée depuis le pied de page et les formulaires.
          Tant qu’un champ est vide, le site affiche le texte grisé, rédigé à partir de ce que le site fait vraiment.
          Complétez-le avec les informations de votre entreprise (raison sociale, numéro d’immatriculation, hébergeur).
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
              Partir du texte par défaut pour le compléter
            </button>
          </div>
        </div>
      </section>

      <div class="flex flex-wrap items-center gap-4">
        <AppButton type="submit" :disabled="saving" class="disabled:opacity-40">
          {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
        </AppButton>
        <ul v-if="errors.length" role="alert" class="space-y-1 font-medium text-erreur">
          <li v-for="error in errors" :key="error">{{ error }}</li>
        </ul>
        <p v-else class="text-[0.9375rem]" role="status">{{ message }}</p>
      </div>
    </form>
  </div>
</template>
