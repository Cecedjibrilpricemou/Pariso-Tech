<script setup lang="ts">
import type { RequestOptions } from '#shared/types/site';

const { t, locale } = useI18n();
const site = useSiteStore();
const photo = computed(() => sitePhoto('request', site.pageImage('request'), t('request.aside.photo')));

// Sans ces listes, le formulaire reste utilisable (champs facultatifs masqués).
const { data: options } = await useApi<RequestOptions>(
  '/public/request-options',
  { query: { locale } },
);

usePageSeo({
  title: () => t('request.title'),
  description: () => t('request.lead'),
});

const steps = computed(() => [
  t('request.steps.send'),
  t('request.steps.study'),
  t('request.steps.reply'),
]);
</script>

<template>
  <div>
    <PageIntro :title="t('request.title')" :lead="t('request.lead')" />

    <div
      class="mx-auto grid max-w-7xl grid-cols-1 gap-14 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-20 lg:py-20"
    >
      <div class="min-w-0 max-w-3xl">
        <RequestForm :options="options ?? null" />
      </div>

      <aside
        class="lg:sticky lg:top-28 lg:self-start"
        :aria-label="t('request.aside.label')"
      >
        <div class="relative mb-8 aspect-[4/3] overflow-hidden rounded-2xl bg-brume">
          <AppImage :media="photo" sizes="(min-width: 1024px) 320px, 100vw" class="absolute inset-0 size-full object-cover" />
        </div>
        <h2 class="text-xl">{{ t('request.aside.title') }}</h2>
        <ol class="mt-5 space-y-4">
          <li v-for="(step, i) in steps" :key="i" class="flex gap-4">
            <span
              class="grid size-8 shrink-0 place-items-center rounded-full bg-brume font-display text-sm font-bold"
              aria-hidden="true"
            >
              {{ i + 1 }}
            </span>
            <span class="pt-0.5">{{ step }}</span>
          </li>
        </ol>

        <div
          v-if="site.whatsappUrl || site.contact.email"
          class="mt-10 border-t border-trait pt-8"
        >
          <h2 class="text-xl">{{ t('request.aside.directTitle') }}</h2>
          <p class="mt-2 text-ardoise">{{ t('request.aside.directText') }}</p>
          <ul class="mt-4 space-y-2 font-medium">
            <li v-if="site.whatsappUrl">
              <a
                :href="site.whatsappUrl"
                target="_blank"
                rel="noopener"
                class="underline underline-offset-4"
              >
                {{ t('footer.whatsapp') }}
              </a>
            </li>
            <li v-if="site.contact.email">
              <a
                :href="`mailto:${site.contact.email}`"
                class="break-all underline underline-offset-4"
              >
                {{ site.contact.email }}
              </a>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  </div>
</template>
