<script setup lang="ts">
/** Ancienne adresse : les coordonnées sont maintenant dans « Paramètres ». */
definePageMeta({
  layout: 'admin',
  middleware: [(to) => navigateTo({ path: to.path.replace(/\/coordonnees$/, '/parametres'), query: to.query }, { replace: true })],
});
</script>

<template>
  <div />
</template>
