<script setup lang="ts">
import type { Service } from '#shared/types/site';

/**
 * Services de l'accueil, en cartes : 3 par ligne sur grand écran, 2 sur
 * tablette, 1 sur téléphone. Une dernière ligne incomplète est centrée.
 * Au survol, la carte se soulève et son carré d'icône passe à l'orange.
 * Toute la carte mène à la demande de devis du service.
 */
defineProps<{ items: Service[] }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>

<template>
  <ul class="flex flex-wrap justify-center gap-6">
    <li
      v-for="service in items"
      :key="service.slug"
      class="group flex w-full sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]"
    >
      <article
        class="relative flex w-full flex-col rounded-2xl bg-surface p-6 ring-1 ring-trait transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-28px_rgb(10_26_51/0.45)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:p-7"
      >
        <span
          v-if="iconFor(service.icon)"
          class="mb-6 flex size-14 items-center justify-center rounded-2xl bg-encre text-action transition-colors duration-300 group-hover:bg-action group-hover:text-white motion-reduce:transition-none dark:bg-white/10 dark:group-hover:bg-action dark:group-hover:text-encre"
        >
          <AppIcon :name="service.icon" class="size-7" />
        </span>
        <h3 class="text-xl">{{ service.title }}</h3>
        <p v-if="service.description" class="mt-3 text-ardoise">{{ service.description }}</p>
        <NuxtLink
          :to="localePath({ name: 'demande', query: { type: 'devis', service: service.slug } })"
          class="mt-auto self-start pt-6 font-semibold underline underline-offset-4 after:absolute after:inset-0 after:rounded-2xl"
        >
          {{ t('request.quoteService') }}<span class="sr-only"> : {{ service.title }}</span>
        </NuxtLink>
      </article>
    </li>
  </ul>
</template>
