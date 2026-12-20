<script setup lang="ts">
const { t } = useI18n();
const localePath = useLocalePath();
const site = useSiteStore();
const year = new Date().getFullYear();
</script>

<template>
  <footer class="sur-fond-sombre bg-nuit-profond text-ardoise-clair">
    <div
      class="mx-auto grid max-w-7xl gap-12 px-5 pt-16 pb-10 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]"
    >
      <div class="max-w-xs">
        <NuxtLink :to="localePath('/')" :aria-label="t('brand.home')">
          <AppLogo tone="light" />
        </NuxtLink>
        <p class="mt-5 text-[0.9375rem]">{{ t('footer.tagline') }}</p>
      </div>

      <section aria-labelledby="pied-contact">
        <h2 id="pied-contact" class="text-base text-white">{{ t('footer.contact') }}</h2>
        <ul v-if="site.hasContact" class="mt-4 space-y-2.5 text-[0.9375rem]">
          <li v-if="site.contact.email">
            <a :href="`mailto:${site.contact.email}`" class="hover:text-white">
              {{ site.contact.email }}
            </a>
          </li>
          <li v-if="site.contact.phone">
            <a :href="`tel:${site.contact.phone.replace(/\s/g, '')}`" class="hover:text-white">
              {{ site.contact.phone }}
            </a>
          </li>
          <li v-if="site.whatsappUrl">
            <a :href="site.whatsappUrl" rel="noopener" target="_blank" class="hover:text-white">
              {{ t('footer.whatsapp') }}
            </a>
          </li>
          <li v-if="site.contact.address" class="whitespace-pre-line">
            {{ site.contact.address }}
          </li>
        </ul>
        <p v-else class="mt-4 text-[0.9375rem]">{{ t('footer.noContact') }}</p>
      </section>

      <section aria-labelledby="pied-entreprise">
        <h2 id="pied-entreprise" class="text-base text-white">{{ t('footer.company') }}</h2>
        <ul class="mt-4 space-y-2.5 text-[0.9375rem]">
          <li>
            <NuxtLink :to="localePath('demande')" class="hover:text-white">
              {{ t('footer.request') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('actualites')" class="hover:text-white">
              {{ t('footer.news') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('carrieres')" class="hover:text-white">
              {{ t('footer.careers') }}
            </NuxtLink>
          </li>
        </ul>
      </section>

      <div class="space-y-10">
        <section v-if="site.socials.length" aria-labelledby="pied-reseaux">
          <h2 id="pied-reseaux" class="text-base text-white">{{ t('footer.socials') }}</h2>
          <ul class="mt-4 space-y-2.5 text-[0.9375rem]">
            <li v-for="social in site.socials" :key="social.network">
              <a :href="social.url" rel="noopener" target="_blank" class="hover:text-white">
                {{ social.label }}
              </a>
            </li>
          </ul>
        </section>
        <section aria-labelledby="pied-langue">
          <h2 id="pied-langue" class="text-base text-white">{{ t('lang.label') }}</h2>
          <LanguageSwitcher class="mt-4 inline-block text-[0.9375rem] hover:text-white" />
        </section>
      </div>
    </div>

    <div class="mx-auto max-w-7xl px-5 sm:px-8">
      <p class="border-t border-white/10 py-6 text-sm">
        © {{ year }} Pariso Tech. {{ t('footer.rights') }}
      </p>
    </div>
  </footer>
</template>
