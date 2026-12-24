<script setup lang="ts">
/**
 * Vidéo YouTube ou Vimeo chargée seulement au clic : aucune requête vers ces
 * services tant que le visiteur ne lance pas la vidéo. Autre adresse : lien.
 */
const props = defineProps<{ url: string; title: string }>();
const { t } = useI18n();

const embed = computed(() => {
  try {
    const u = new URL(props.url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host === 'youtube.com')
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)/)?.[1] ?? null;
    if (id && /^[\w-]{6,}$/.test(id))
      return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    const vimeo = host === 'vimeo.com' && u.pathname.match(/^\/(\d+)/)?.[1];
    if (vimeo) return `https://player.vimeo.com/video/${vimeo}?autoplay=1&dnt=1`;
  } catch {
    // adresse invalide : lien simple
  }
  return null;
});

const playing = ref(false);
</script>

<template>
  <div v-if="embed">
    <div v-if="playing" class="aspect-video overflow-hidden rounded-xl bg-encre">
      <iframe
        :src="embed"
        :title="title"
        class="size-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowfullscreen
      />
    </div>
    <AppButton v-else variant="contour" @click="playing = true">
      <svg viewBox="0 0 20 20" class="mr-2 size-4" aria-hidden="true">
        <path d="M6 4l10 6-10 6z" fill="currentColor" />
      </svg>
      {{ t('testimonials.watch') }}
    </AppButton>
  </div>
  <a v-else :href="url" target="_blank" rel="noopener" class="font-medium underline underline-offset-4">
    {{ t('testimonials.watch') }}
  </a>
</template>
