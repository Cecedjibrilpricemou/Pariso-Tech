<script setup lang="ts">
/**
 * Vérification anti-robots Cloudflare Turnstile.
 * Sans clé publique (NUXT_PUBLIC_TURNSTILE_SITE_KEY), rien ne s'affiche et
 * le jeton reste vide : l'API n'exige alors pas de vérification.
 */
const token = defineModel<string>({ default: '' });

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const siteKey = useRuntimeConfig().public.turnstileSiteKey;
const { locale } = useI18n();
const container = ref<HTMLElement | null>(null);
let widgetId: string | null = null;

if (siteKey) {
  useHead({
    script: [
      {
        key: 'turnstile',
        src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
        async: true,
        defer: true,
      },
    ],
  });
}

function render() {
  if (!container.value || !window.turnstile || widgetId) return;
  widgetId = window.turnstile.render(container.value, {
    sitekey: siteKey,
    language: locale.value,
    callback: (value: string) => (token.value = value),
    'expired-callback': () => (token.value = ''),
    'error-callback': () => (token.value = ''),
  });
}

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  if (!siteKey) return;
  // Le script arrive de façon asynchrone : on attend qu'il soit prêt.
  timer = setInterval(() => {
    if (window.turnstile) {
      clearInterval(timer);
      render();
    }
  }, 200);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
});

/** Nouveau jeton après un envoi (un jeton ne sert qu'une fois). */
function reset() {
  token.value = '';
  if (widgetId && window.turnstile) window.turnstile.reset(widgetId);
}
defineExpose({ reset, enabled: Boolean(siteKey) });
</script>

<template>
  <div v-if="siteKey" ref="container" class="min-h-[65px]" />
</template>
