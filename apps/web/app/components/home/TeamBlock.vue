<script setup lang="ts">
import type { Media } from '#shared/types/site';
import { LifeBuoy, MapPin, Smartphone } from '@lucide/vue';

/** « L'équipe » : photo et engagements. Titre et texte modifiables dans le back office. */
const props = defineProps<{ image: Media | null }>();
const { t } = useI18n();
const photo = computed(() => sitePhoto('team', props.image, t('home.photos.team')));
const POINTS = [
  { key: 'local', icon: MapPin },
  { key: 'mobile', icon: Smartphone },
  { key: 'support', icon: LifeBuoy },
] as const;
</script>

<template>
  <div class="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
    <div class="relative aspect-[3/2] overflow-hidden rounded-bloc bg-brume lg:col-span-7">
      <AppImage
        :media="photo"
        sizes="(min-width: 1280px) 720px, (min-width: 1024px) 58vw, 100vw"
        class="absolute inset-0 size-full object-cover"
      />
    </div>

    <ul class="space-y-8 lg:col-span-5">
      <li v-for="point in POINTS" :key="point.key" class="flex gap-5">
        <span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface text-nuit" aria-hidden="true">
          <component :is="point.icon" class="size-6" :stroke-width="1.75" />
        </span>
        <div>
          <h3 class="text-lg">{{ t(`home.team.${point.key}.title`) }}</h3>
          <p class="mt-1.5 text-ardoise">{{ t(`home.team.${point.key}.text`) }}</p>
        </div>
      </li>
    </ul>
  </div>
</template>
