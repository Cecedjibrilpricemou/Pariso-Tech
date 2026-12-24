<script setup lang="ts">
const { t } = useI18n();
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#contenu"
      class="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-nuit focus:px-4 focus:py-2 focus:text-inverse"
    >
      {{ t('skipToContent') }}
    </a>
    <SiteHeader />
    <main id="contenu" tabindex="-1" class="flex-1 outline-none">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
