<script setup lang="ts">
/** Onglets de la page Administrateurs (propriétaire seul) : comptes et sécurité. */
const base = useAdminBase();
const route = useRoute();
const tabs = computed(() => [
  { to: `${base.value}/administrateurs`, label: tr('Comptes') },
  { to: `${base.value}/administrateurs/securite`, label: tr('Sécurité') },
]);
</script>

<template>
  <nav :aria-label="tr('Administrateurs')" class="mb-6 flex gap-2">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="inline-flex h-10 items-center rounded-full px-4 text-[0.9375rem] font-medium"
      :class="route.path === tab.to ? 'bg-nuit text-inverse' : 'bg-surface hover:bg-surface/70'"
      :aria-current="route.path === tab.to ? 'page' : undefined"
    >
      {{ tab.label }}
    </NuxtLink>
  </nav>
</template>
