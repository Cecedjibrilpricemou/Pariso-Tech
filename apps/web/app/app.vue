<script setup lang="ts">
// Langue du document, liens hreflang et réglages communs à toutes les pages.
const head = useLocaleHead();
const site = useSiteStore();
await callOnce('site-settings', site.load);

/** Logo choisi dans Paramètres : il remplace l'icône de l'onglet (même clé). */
const icon = computed(() => site.settings?.logo?.icon ?? null);
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs.lang },
  link: head.value.link,
  meta: head.value.meta,
}));
useHead(() => ({
  link: icon.value
    ? [
        { key: 'favicon', rel: 'icon', type: 'image/png', href: icon.value },
        { key: 'apple-touch-icon', rel: 'apple-touch-icon', href: icon.value },
      ]
    : [],
}));
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtPwaManifest />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
