<script setup lang="ts">
// Page provisoire : le formulaire guidé arrive avec le lot 9.
const { t } = useI18n();
const site = useSiteStore();

useSeoMeta({
  title: () => t('request.title'),
  robots: 'noindex',
});
</script>

<template>
  <section class="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
    <h1 class="max-w-2xl text-4xl sm:text-5xl">{{ t('request.title') }}</h1>
    <p class="mt-6 max-w-xl text-xl text-ardoise">{{ t('request.soon') }}</p>
    <template v-if="site.contact.email || site.whatsappUrl">
      <p class="mt-8 max-w-xl">{{ t('request.meanwhile') }}</p>
      <div class="mt-6 flex flex-wrap gap-4">
        <AppButton v-if="site.whatsappUrl" :href="site.whatsappUrl" size="lg">
          {{ t('footer.whatsapp') }}
        </AppButton>
        <AppButton
          v-if="site.contact.email"
          :href="`mailto:${site.contact.email}`"
          variant="contour"
          size="lg"
        >
          {{ site.contact.email }}
        </AppButton>
      </div>
    </template>
  </section>
</template>
