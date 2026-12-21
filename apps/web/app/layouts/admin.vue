<script setup lang="ts">
import { CalendarClock, ExternalLink, Inbox, LayoutDashboard, LogOut, Menu, Star, UserRound, X } from '@lucide/vue';

/**
 * Mise en page du back office. Rendu uniquement dans le navigateur : les
 * données passent par le cookie de session, réservé aux appels à /api.
 */
const route = useRoute();
const base = useAdminBase();
const admin = useAdminStore();
const menuOpen = ref(false);

useHead({
  titleTemplate: (title) => (title ? `${title} – Back office` : 'Back office'),
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
});

const isLogin = computed(() => route.name === 'espace-connexion');

const links = computed(() => [
  { to: base.value, label: 'Tableau de bord', icon: LayoutDashboard, exact: true },
  { to: `${base.value}/demandes`, label: 'Demandes', icon: Inbox, badge: admin.counts.newRequests },
  { to: `${base.value}/creneaux`, label: 'Créneaux de démo', icon: CalendarClock },
  { to: `${base.value}/avis`, label: 'Avis', icon: Star, badge: admin.counts.pendingReviews },
  { to: `${base.value}/compte`, label: 'Mon compte', icon: UserRound },
]);

const isActive = (link: { to: string; exact?: boolean }) =>
  link.exact ? route.path === link.to : route.path === link.to || route.path.startsWith(`${link.to}/`);

// Pastilles à jour à chaque changement de page ; menu mobile refermé.
watch(
  () => route.path,
  () => {
    menuOpen.value = false;
    if (admin.me) admin.refreshCounts();
  },
  { immediate: true },
);
watch(() => admin.me, (me) => me && admin.refreshCounts());

async function logout() {
  await admin.logout();
  await navigateTo(`${base.value}/connexion`);
}
</script>

<template>
  <ClientOnly>
    <div v-if="isLogin" class="grid min-h-dvh place-items-center bg-brume px-5 py-12">
      <slot />
    </div>

    <div v-else class="min-h-dvh bg-brume lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#contenu-admin"
        class="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2"
      >
        Aller au contenu
      </a>

      <!-- Barre du haut (téléphone) -->
      <div class="sur-fond-sombre flex h-16 items-center justify-between bg-nuit px-5 text-white lg:hidden">
        <AppLogo tone="light" :with-name="false" />
        <span class="font-display font-semibold">Back office</span>
        <button
          type="button"
          class="grid size-11 place-items-center rounded-md"
          :aria-expanded="menuOpen"
          aria-controls="menu-admin"
          @click="menuOpen = !menuOpen"
        >
          <component :is="menuOpen ? X : Menu" class="size-6" aria-hidden="true" />
          <span class="sr-only">{{ menuOpen ? 'Fermer le menu' : 'Ouvrir le menu' }}</span>
        </button>
      </div>

      <aside
        id="menu-admin"
        class="sur-fond-sombre bg-nuit text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col"
        :class="menuOpen ? 'block' : 'hidden lg:flex'"
      >
        <div class="hidden h-20 items-center gap-3 px-6 lg:flex">
          <AppLogo tone="light" :with-name="false" />
          <span class="leading-tight">
            <span class="block font-display font-semibold">Pariso Tech</span>
            <span class="block text-sm text-ardoise-clair">Back office</span>
          </span>
        </div>

        <nav aria-label="Back office" class="px-3 py-3 lg:flex-1">
          <ul class="space-y-1">
            <li v-for="link in links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="relative flex h-11 items-center gap-3 rounded-md px-3 font-medium transition-colors duration-150"
                :class="isActive(link) ? 'bg-white/10 text-white' : 'text-ardoise-clair hover:bg-white/5 hover:text-white'"
                :aria-current="isActive(link) ? 'page' : undefined"
              >
                <span
                  v-if="isActive(link)"
                  class="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-action"
                  aria-hidden="true"
                />
                <component :is="link.icon" class="size-5 shrink-0" :stroke-width="1.75" aria-hidden="true" />
                <span class="flex-1">{{ link.label }}</span>
                <span
                  v-if="link.badge"
                  class="min-w-6 rounded-full bg-action px-1.5 text-center text-sm font-semibold text-nuit"
                >
                  {{ link.badge }}<span class="sr-only"> à traiter</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
        </nav>

        <div class="border-t border-white/10 px-3 py-4">
          <p v-if="admin.me" class="truncate px-3 text-sm text-ardoise-clair" :title="admin.me.email">
            {{ admin.me.email }}
          </p>
          <a
            href="/"
            target="_blank"
            rel="noopener"
            class="mt-2 flex h-10 items-center gap-3 rounded-md px-3 text-ardoise-clair hover:bg-white/5 hover:text-white"
          >
            <ExternalLink class="size-5" :stroke-width="1.75" aria-hidden="true" />
            Voir le site
          </a>
          <button
            type="button"
            class="flex h-10 w-full items-center gap-3 rounded-md px-3 text-ardoise-clair hover:bg-white/5 hover:text-white"
            @click="logout"
          >
            <LogOut class="size-5" :stroke-width="1.75" aria-hidden="true" />
            Se déconnecter
          </button>
        </div>
      </aside>

      <main id="contenu-admin" tabindex="-1" class="min-w-0 px-5 py-8 outline-none sm:px-8 lg:px-10 lg:py-10">
        <slot />
      </main>
    </div>

    <template #fallback>
      <div class="grid min-h-dvh place-items-center bg-brume text-ardoise" role="status">Chargement…</div>
    </template>
  </ClientOnly>
</template>
