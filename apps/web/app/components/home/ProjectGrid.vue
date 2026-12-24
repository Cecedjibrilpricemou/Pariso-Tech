<script setup lang="ts">
import type { ProjectSummary } from '#shared/types/site';

defineProps<{ items: ProjectSummary[] }>();
const localePath = useLocalePath();
</script>

<template>
  <ul class="grid gap-x-10 gap-y-14 md:grid-cols-2">
    <li v-for="project in items" :key="project.slug">
      <NuxtLink
        :to="localePath({ name: 'realisations-slug', params: { slug: project.slug } })"
        class="group block"
      >
        <div class="aspect-[4/3] overflow-hidden rounded-2xl bg-brume">
          <AppImage
            v-if="project.cover"
            :media="project.cover"
            sizes="(min-width: 768px) 50vw, 100vw"
            class="size-full object-cover"
          />
          <!-- Sans image : le nom du client sur fond bleu nuit, comme l'accueil. -->
          <div v-else class="flex size-full items-end bg-encre p-8" aria-hidden="true">
            <span class="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {{ project.clientName }}
            </span>
          </div>
        </div>
        <p class="mt-5 text-sm text-ardoise">
          {{ project.clientName }}<template v-if="project.sector">, {{ project.sector }}</template>
        </p>
        <h3 class="mt-1 text-2xl underline-offset-4 group-hover:underline">{{ project.title }}</h3>
      </NuxtLink>
    </li>
  </ul>
</template>
