import type { PageImageSlot, PublicSettings, SocialNetwork } from '#shared/types/site';

const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  x: 'X',
  youtube: 'YouTube',
  tiktok: 'TikTok',
};

/** Coordonnées, réseaux sociaux et photos des pages, chargés une fois pour tout le site. */
export const useSiteStore = defineStore('site', () => {
  const settings = ref<PublicSettings | null>(null);

  async function load() {
    const { $api, $i18n } = useNuxtApp();
    // Le site reste affichable si l'API ne répond pas : pied de page réduit,
    // photos par défaut.
    settings.value = await $api<PublicSettings>('/public/settings', {
      query: { locale: $i18n.locale.value },
    }).catch(() => null);
  }

  /** Photo d'en-tête d'une page : choisie dans le back office, sinon null. */
  const pageImage = (slot: PageImageSlot) => settings.value?.images?.[slot] ?? null;

  const contact = computed(() => settings.value?.contact ?? {});

  /** Lien wa.me à partir du numéro au format international (+224…). */
  const whatsappUrl = computed(() => {
    const digits = settings.value?.whatsapp.number?.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  });

  const socials = computed(() =>
    (Object.keys(SOCIAL_LABELS) as SocialNetwork[])
      .map((network) => ({
        network,
        label: SOCIAL_LABELS[network],
        url: settings.value?.socials[network] ?? '',
      }))
      .filter((s) => s.url),
  );

  const hasContact = computed(() => {
    const { email, phone, address } = contact.value;
    return Boolean(email || phone || address || whatsappUrl.value);
  });

  const platforms = computed(() => settings.value?.platforms ?? []);

  return { settings, load, contact, whatsappUrl, socials, hasContact, pageImage, platforms };
});
