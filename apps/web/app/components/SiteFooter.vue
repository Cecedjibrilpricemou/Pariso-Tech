<script setup lang="ts">
import { ArrowUp, Mail, MapPin, MessageCircle, Phone } from '@lucide/vue';

const { t } = useI18n();
const localePath = useLocalePath();
const site = useSiteStore();
const year = new Date().getFullYear();

/** Liens du pied de page : les blocs de l'accueil, puis les pages. */
const links = computed(() => [
  { to: { path: localePath('/'), hash: '#plateformes' }, label: t('nav.platforms') },
  { to: { path: localePath('/'), hash: '#services' }, label: t('nav.services') },
  { to: { path: localePath('/'), hash: '#projets' }, label: t('nav.projects') },
  { to: localePath('actualites'), label: t('footer.news') },
  { to: localePath('carrieres'), label: t('footer.careers') },
  { to: localePath('demande'), label: t('footer.request') },
]);

/** L'adresse e-mail ne se coupe qu'après le « @ ». */
const email = computed(() => {
  const value = site.contact.email ?? '';
  const at = value.indexOf('@');
  return at > 0 ? { local: value.slice(0, at), domain: value.slice(at) } : { local: value, domain: '' };
});

function backToTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}
</script>

<template>
  <footer class="sur-fond-sombre bg-encre-profond text-ardoise-clair">
    <div
      class="mx-auto grid max-w-7xl grid-cols-2 gap-x-8 gap-y-12 px-5 pt-16 pb-10 sm:px-8 lg:grid-cols-[1.35fr_1.1fr_0.8fr_0.8fr] lg:gap-x-12"
    >
      <div class="col-span-2 max-w-sm lg:col-span-1">
        <NuxtLink :to="localePath('/')" :aria-label="t('brand.home')">
          <AppLogo tone="light" />
        </NuxtLink>
        <p class="mt-5 text-[0.9375rem] leading-relaxed">{{ t('footer.tagline') }}</p>

        <section v-if="site.socials.length" aria-labelledby="pied-reseaux" class="mt-7">
          <h2 id="pied-reseaux" class="sr-only">{{ t('footer.socials') }}</h2>
          <ul class="flex flex-wrap gap-2.5">
            <li v-for="social in site.socials" :key="social.network">
              <a
                :href="social.url"
                rel="noopener"
                target="_blank"
                :aria-label="social.label"
                :title="social.label"
                class="reseau grid size-10 place-items-center rounded-full text-white ring-1 ring-white/15"
              >
                <SocialIcon :network="social.network" class="size-[1.15rem]" />
              </a>
            </li>
          </ul>
        </section>

        <LanguageSwitcher class="mt-7 rounded-full px-4 py-2 text-[0.9375rem] text-white ring-1 ring-white/15 hover:no-underline hover:ring-white/40" />
      </div>

      <section aria-labelledby="pied-contact" class="col-span-2 lg:col-span-1">
        <h2 id="pied-contact" class="text-base text-white">{{ t('footer.contact') }}</h2>
        <ul v-if="site.hasContact" class="mt-5 grid gap-3.5 text-[0.9375rem]">
          <li v-if="site.contact.email" class="flex items-center gap-3">
            <span class="pastille"><Mail class="size-4" aria-hidden="true" /></span>
            <a :href="`mailto:${site.contact.email}`" class="lien min-w-0 break-words">{{ email.local }}<wbr />{{ email.domain }}</a>
          </li>
          <li v-if="site.contact.phone" class="flex items-center gap-3">
            <span class="pastille"><Phone class="size-4" aria-hidden="true" /></span>
            <a :href="`tel:${site.contact.phone.replace(/\s/g, '')}`" class="lien">{{ displayPhone(site.contact.phone) }}</a>
          </li>
          <li v-if="site.whatsappUrl" class="flex items-center gap-3">
            <span class="pastille"><MessageCircle class="size-4" aria-hidden="true" /></span>
            <a :href="site.whatsappUrl" rel="noopener" target="_blank" class="lien">{{ t('footer.whatsapp') }}</a>
          </li>
          <li v-if="site.contact.address" class="flex items-start gap-3">
            <span class="pastille"><MapPin class="size-4" aria-hidden="true" /></span>
            <span class="pt-1.5 whitespace-pre-line">{{ site.contact.address }}</span>
          </li>
        </ul>
        <p v-else class="mt-5 text-[0.9375rem]">{{ t('footer.noContact') }}</p>
      </section>

      <section aria-labelledby="pied-entreprise">
        <h2 id="pied-entreprise" class="text-base text-white">{{ t('footer.company') }}</h2>
        <ul class="mt-5 space-y-2.5 text-[0.9375rem]">
          <li v-for="link in links" :key="link.label">
            <NuxtLink :to="link.to" class="lien">{{ link.label }}</NuxtLink>
          </li>
        </ul>
      </section>

      <section v-if="site.platforms.length" aria-labelledby="pied-plateformes">
        <h2 id="pied-plateformes" class="text-base text-white">{{ t('footer.platforms') }}</h2>
        <ul class="mt-5 space-y-2.5 text-[0.9375rem]">
          <li v-for="platform in site.platforms" :key="platform.slug">
            <NuxtLink :to="localePath({ name: 'plateformes-slug', params: { slug: platform.slug } })" class="lien">
              {{ platform.name }}
            </NuxtLink>
          </li>
        </ul>
      </section>
    </div>

    <div class="mx-auto max-w-7xl px-5 sm:px-8">
      <div class="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-white/10 py-6 text-sm">
        <p>© {{ year }} Pariso Tech. {{ t('footer.rights') }}</p>
        <div class="flex items-center gap-6">
          <NuxtLink :to="localePath('confidentialite')" class="lien">{{ t('legal.link') }}</NuxtLink>
          <button
            type="button"
            class="reseau grid size-10 shrink-0 place-items-center rounded-full text-white ring-1 ring-white/15"
            :aria-label="t('footer.backToTop')"
            :title="t('footer.backToTop')"
            @click="backToTop"
          >
            <ArrowUp class="size-4.5" :stroke-width="2" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
/* Liens : blanc au survol, soulignés d'orange. */
.lien {
  text-decoration-line: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
  transition:
    color 0.15s,
    text-decoration-color 0.15s;
}
.lien:hover {
  color: #fff;
  text-decoration-color: var(--color-action);
}

.pastille {
  display: grid;
  flex-shrink: 0;
  width: 2.25rem;
  height: 2.25rem;
  place-items: center;
  border-radius: 0.625rem;
  background-color: rgb(255 255 255 / 0.05);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1);
  color: var(--color-action-vif);
}

.reseau {
  transition:
    background-color 0.15s,
    color 0.15s;
}
.reseau:hover {
  background-color: var(--color-action);
  color: var(--color-encre-profond);
}

@media (prefers-reduced-motion: reduce) {
  .lien,
  .reseau {
    transition: none;
  }
}
</style>
