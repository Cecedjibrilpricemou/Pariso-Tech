<script setup lang="ts">
/** En-tête du site public. Pas de lien de connexion : le back office n'est pas annoncé. */
const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();

const links = computed(() => [
  { to: { path: localePath('/'), hash: '#plateformes' }, label: t('nav.platforms') },
  { to: { path: localePath('/'), hash: '#services' }, label: t('nav.services') },
  { to: { path: localePath('/'), hash: '#projets' }, label: t('nav.projects') },
  { to: localePath('actualites'), label: t('nav.news') },
]);

const menuOpen = ref(false);
watch(() => route.fullPath, () => (menuOpen.value = false));
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-trait bg-surface/95 backdrop-blur">
    <div class="mx-auto flex h-18 max-w-7xl items-center gap-8 px-5 sm:px-8">
      <NuxtLink :to="localePath('/')" :aria-label="t('brand.home')">
        <AppLogo />
      </NuxtLink>

      <nav :aria-label="t('nav.label')" class="hidden lg:block">
        <ul class="flex gap-7 text-[0.9375rem] font-medium">
          <li v-for="link in links" :key="link.label">
            <NuxtLink
              :to="link.to"
              class="underline-offset-8 hover:underline"
            >
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="ml-auto flex items-center gap-4 lg:gap-6">
        <div class="flex items-center gap-2 text-ardoise">
          <LanguageSwitcher compact class="hidden lg:inline-flex" />
          <ThemeToggle compact />
        </div>
        <div class="hidden sm:block">
          <AppButton :to="localePath('demande')">{{ t('cta.request') }}</AppButton>
        </div>
        <button
          type="button"
          class="-mr-2 inline-flex size-11 items-center justify-center rounded-md lg:hidden"
          :aria-expanded="menuOpen"
          aria-controls="menu-mobile"
          :aria-label="menuOpen ? t('nav.closeMenu') : t('nav.openMenu')"
          @click="menuOpen = !menuOpen"
        >
          <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
            <path
              v-if="menuOpen"
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <path
              v-else
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <div
      v-show="menuOpen"
      id="menu-mobile"
      class="border-t border-trait bg-surface px-5 pb-6 sm:px-8 lg:hidden"
    >
      <nav :aria-label="t('nav.label')">
        <ul class="divide-y divide-trait text-lg font-medium">
          <li v-for="link in links" :key="link.label">
            <NuxtLink
              :to="link.to"
              class="block py-3.5"
              @click="menuOpen = false"
            >
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
      <div class="mt-4 flex flex-col gap-4">
        <AppButton :to="localePath('demande')" size="lg">
          {{ t('cta.request') }}
        </AppButton>
        <LanguageSwitcher class="self-start py-2 text-ardoise" />
      </div>
    </div>
  </header>
</template>
