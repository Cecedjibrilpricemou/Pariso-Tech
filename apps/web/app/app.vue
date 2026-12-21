<script setup lang="ts">
// Langue du document, liens hreflang et réglages communs à toutes les pages.
const head = useLocaleHead();
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs.lang },
  link: head.value.link,
  meta: head.value.meta,
}));

const site = useSiteStore();
await callOnce('site-settings', site.load);
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtPwaManifest />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
