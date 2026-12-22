<script setup lang="ts">
import type { LegalContent } from '#shared/types/site';
import type { LegalContext } from '~/utils/legal-defaults';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();
const site = useSiteStore();
const antiBot = Boolean(useRuntimeConfig().public.turnstileSiteKey);

// Sans réponse de l'API, la page garde ses textes par défaut.
const { data } = await useApi<LegalContent>('/public/legal', { query: { locale } });

const context = computed<LegalContext>(() => ({
  ...site.contact,
  requestPath: localePath('demande'),
  antiBot,
}));

const sections = computed(() => [
  { id: 'mentions-legales', title: t('legal.notice'), text: data.value?.notice || defaultNotice(locale.value, context.value) },
  { id: 'donnees', title: t('legal.privacy'), text: data.value?.privacy || defaultPrivacy(locale.value, context.value) },
]);

usePageSeo({ title: () => t('legal.title'), description: () => t('legal.lead') });
</script>

<template>
  <div>
    <PageIntro :title="t('legal.title')" :lead="t('legal.lead')" />

    <div class="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16 lg:py-20">
      <nav :aria-label="t('legal.onThisPage')" class="lg:sticky lg:top-28 lg:self-start">
        <p class="text-sm font-semibold text-ardoise">{{ t('legal.onThisPage') }}</p>
        <ul class="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-l-2 border-trait pl-4 lg:block lg:space-y-2">
          <li v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" class="font-medium underline-offset-4 hover:underline">{{ section.title }}</a>
          </li>
        </ul>
      </nav>

      <div class="max-w-3xl">
        <section
          v-for="(section, i) in sections"
          :id="section.id"
          :key="section.id"
          :aria-labelledby="`titre-${section.id}`"
          class="scroll-mt-28"
          :class="i > 0 ? 'mt-14 border-t border-trait pt-14' : ''"
        >
          <h2 :id="`titre-${section.id}`" class="text-3xl">{{ section.title }}</h2>
          <ProseContent :source="section.text" markdown class="mt-6" />
        </section>

        <p v-if="data?.updatedAt" class="mt-14 text-sm text-ardoise">
          {{ t('legal.updated', { date: formatDate(data.updatedAt) }) }}
        </p>
      </div>
    </div>
  </div>
</template>
