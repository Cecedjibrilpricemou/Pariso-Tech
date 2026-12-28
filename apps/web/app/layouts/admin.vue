<script setup lang="ts">
import type { Component } from 'vue';
import {
  BriefcaseBusiness,
  CalendarClock,
  Home,
  Images,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  ScrollText,
  Search,
  Settings,
  Star,
  Users,
  X,
} from '@lucide/vue';

/**
 * Mise en page du back office. Rendu uniquement dans le navigateur : les
 * données passent par le cookie de session, réservé aux appels à /api.
 */
const route = useRoute();
const base = useAdminBase();
const admin = useAdminStore();
const menuOpen = ref(false);

useHead({
  titleTemplate: (title) => (title ? `${title} – Back office` : tr('Back office')),
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
  htmlAttrs: { lang: () => boLang.value },
});
/** Changement de langue : la page ouverte est recréée (voir le gabarit). */
const langKey = computed(() => boLang.value);

const isLogin = computed(() => route.name === 'espace-connexion');

interface NavLink {
  to: string;
  label: string;
  icon: Component;
  exact?: boolean;
  badge?: number;
  /** Sous-adresses qui ont leur propre entrée de menu. */
  except?: string[];
  /** Droit demandé ; « owner » : propriétaire seul. Sans valeur : ouvert à tous. */
  needs?: Permission | 'owner';
}

const groups = computed<{ label: string; links: NavLink[] }[]>(() => {
  const b = base.value;
  const all: { label: string; links: NavLink[] }[] = [
    {
      label: tr('Suivi'),
      links: [
        { to: b, label: tr('Tableau de bord'), icon: LayoutDashboard, exact: true },
        { to: `${b}/demandes`, label: tr('Demandes'), icon: Inbox, badge: admin.counts.newRequests, needs: 'requests' },
        { to: `${b}/messages`, label: tr('Messages'), icon: Mail, badge: admin.counts.newMessages, needs: 'messages' },
        { to: `${b}/creneaux`, label: tr('Créneaux de démo'), icon: CalendarClock, needs: 'slots' },
        { to: `${b}/avis`, label: tr('Avis'), icon: Star, badge: admin.counts.pendingReviews, needs: 'reviews' },
      ],
    },
    {
      label: tr('Site'),
      links: [
        { to: `${b}/accueil`, label: tr('Page d’accueil'), icon: Home, needs: 'home' },
        {
          to: `${b}/contenus`,
          label: tr('Contenus'),
          icon: LayoutGrid,
          except: [`${b}/contenus/actualites`, `${b}/contenus/offres`],
          needs: 'content',
        },
        { to: `${b}/contenus/actualites`, label: tr('Actualités'), icon: Newspaper, needs: 'posts' },
        { to: `${b}/contenus/offres`, label: tr('Offres d’emploi'), icon: BriefcaseBusiness, needs: 'jobs' },
        { to: `${b}/images`, label: tr('Images'), icon: Images, needs: 'media' },
      ],
    },
    {
      label: tr('Réglages'),
      links: [
        { to: `${b}/parametres`, label: tr('Paramètres'), icon: Settings, needs: 'settings' },
        { to: `${b}/administrateurs`, label: tr('Administrateurs'), icon: Users, needs: 'owner' },
        { to: `${b}/journal`, label: tr('Journal d’activité'), icon: ScrollText, needs: 'owner' },
      ],
    },
  ];
  // Rubriques non cochées par le propriétaire : absentes du menu.
  const allowed = (link: NavLink) =>
    !link.needs || (link.needs === 'owner' ? admin.isOwner : admin.can(link.needs));
  return all
    .map((group) => ({ ...group, links: group.links.filter(allowed) }))
    .filter((group) => group.links.length);
});

const within = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
const isActive = (link: NavLink) =>
  link.exact
    ? route.path === link.to
    : within(route.path, link.to) && !(link.except ?? []).some((prefix) => within(route.path, prefix));
/** Sous le nom du site : la personne connectée. */
const whoAmI = computed(() => admin.me?.name?.trim() || admin.me?.email || tr('Back office'));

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

/** Écran bas : le menu défile jusqu'à la page ouverte (sinon elle peut être cachée en bas). */
function revealActive() {
  // Après l'affichage du menu (ClientOnly l'ajoute un peu après le montage).
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      document.querySelector('#menu-admin nav [aria-current="page"]')?.scrollIntoView({ block: 'center' }),
    ),
  );
}
watch(() => [route.path, admin.me?.id], revealActive);
onMounted(revealActive);

// ── Menu réduit (ordinateur) : icônes seules, choix gardé sur cet appareil ──
const MENU_KEY = 'bo-menu-reduit';
const collapsed = ref(false);
function toggleCollapsed() {
  collapsed.value = !collapsed.value;
  localStorage.setItem(MENU_KEY, collapsed.value ? '1' : '0');
}

// ── Recherche rapide d'une demande (nom, entreprise, référence…) ──
const search = ref('');
const searchInput = ref<HTMLInputElement | null>(null);
async function submitSearch() {
  const q = search.value.trim();
  search.value = '';
  await navigateTo({ path: `${base.value}/demandes`, query: q ? { q } : {} });
}
async function focusSearch() {
  if (collapsed.value) toggleCollapsed();
  // Sur téléphone, le menu (et donc la recherche) est replié : on l'ouvre.
  if (!window.matchMedia('(min-width: 1024px)').matches) menuOpen.value = true;
  await nextTick();
  searchInput.value?.focus();
}
/** Raccourci « / » : place le curseur dans la recherche, hors d'un champ. */
function onKeydown(event: KeyboardEvent) {
  if (!admin.can('requests')) return;
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
  event.preventDefault();
  focusSearch();
}
onMounted(() => {
  collapsed.value = localStorage.getItem(MENU_KEY) === '1';
  window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

/** Classes d'un texte masqué visuellement quand le menu est réduit (ordinateur). */
const whenCollapsed = (classes: string) => (collapsed.value ? classes : '');

const logout = useAdminLogout();

/** Champ obligatoire vide ou mal rempli : un toast nomme le champ (le navigateur le signale aussi). */
let invalidShown = 0;
function onInvalid(event: Event) {
  const field = event.target as HTMLInputElement;
  if (!field.closest?.('#contenu-admin') || Date.now() - invalidShown < 400) return;
  invalidShown = Date.now();
  const label =
    (field.id && document.querySelector(`label[for="${CSS.escape(field.id)}"]`)?.textContent?.trim()) ||
    field.closest('fieldset')?.querySelector('legend')?.textContent?.trim() ||
    field.getAttribute('aria-label') ||
    '';
  const reason = field.validity.valueMissing ? tr('est à remplir') : tr('n’est pas correctement rempli');
  useToast().error(label ? `Le champ « ${label} » ${reason}.` : `Un champ ${reason}.`, tr('Formulaire incomplet'));
}
onMounted(() => document.addEventListener('invalid', onInvalid, true));
onBeforeUnmount(() => document.removeEventListener('invalid', onInvalid, true));
</script>

<template>
  <ClientOnly>
    <div v-if="isLogin" class="min-h-dvh bg-brume">
      <div :key="langKey"><slot /></div>
    </div>

    <div
      v-else
      class="min-h-dvh bg-brume lg:grid"
      :class="collapsed ? 'lg:grid-cols-[4.75rem_1fr]' : 'lg:grid-cols-[16rem_1fr]'"
    >
      <a
        href="#contenu-admin"
        class="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2"
      >
        {{ tr('Aller au contenu') }}
      </a>

      <!-- Barre du haut (téléphone) -->
      <div class="sur-fond-sombre flex h-16 items-center justify-between bg-encre px-5 text-white lg:hidden">
        <AppLogo tone="light" :with-name="false" />
        <span class="ml-auto"><AdminUserMenu /></span>
        <button
          type="button"
          class="ml-2 grid size-11 place-items-center rounded-md"
          :aria-expanded="menuOpen"
          aria-controls="menu-admin"
          @click="menuOpen = !menuOpen"
        >
          <component :is="menuOpen ? X : Menu" class="size-6" aria-hidden="true" />
          <span class="sr-only">{{ menuOpen ? tr('Fermer le menu') : tr('Ouvrir le menu') }}</span>
        </button>
      </div>

      <!-- Fond bleu sur toute la hauteur de la page ; le contenu du menu reste visible au défilement. -->
      <aside
        id="menu-admin"
        class="sur-fond-sombre bg-encre text-white"
        :class="menuOpen ? 'block' : 'hidden lg:block'"
      >
        <div class="lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
          <div class="hidden h-16 shrink-0 items-center gap-3 lg:flex" :class="collapsed ? 'justify-center' : 'px-6'">
            <button
              type="button"
              class="shrink-0 rounded-lg transition-transform duration-150 hover:scale-105"
              :aria-expanded="!collapsed"
              aria-controls="menu-admin"
              :aria-label="collapsed ? tr('Agrandir le menu') : tr('Réduire le menu')"
              :title="collapsed ? tr('Agrandir le menu') : tr('Réduire le menu')"
              @click="toggleCollapsed"
            >
              <AppLogo tone="light" :with-name="false" />
            </button>
            <span class="min-w-0 leading-tight" :class="whenCollapsed('sr-only')">
              <span class="block font-display font-semibold">Pariso Tech</span>
              <span class="block truncate text-sm text-ardoise-clair" :title="whoAmI">{{ whoAmI }}</span>
            </span>
          </div>

          <!-- Recherche rapide (demandes) -->
          <div v-if="admin.can('requests')" class="px-3 pt-3 pb-1 lg:pt-1">
            <button
              v-if="collapsed"
              type="button"
              class="hidden size-10 place-items-center rounded-md text-ardoise-clair hover:bg-white/5 hover:text-white lg:mx-auto lg:grid"
              :title="tr('Rechercher une demande (/)')"
              @click="focusSearch"
            >
              <Search class="size-5" :stroke-width="1.75" aria-hidden="true" />
              <span class="sr-only">{{ tr('Rechercher une demande') }}</span>
            </button>
            <form role="search" :class="collapsed ? 'lg:hidden' : ''" @submit.prevent="submitSearch">
              <label for="recherche-rapide" class="sr-only">{{ tr('Rechercher une demande') }}</label>
              <div class="relative">
                <Search
                  class="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-ardoise-clair"
                  aria-hidden="true"
                />
                <input
                  id="recherche-rapide"
                  ref="searchInput"
                  v-model="search"
                  type="search"
                  :placeholder="tr('Rechercher')"
                  aria-describedby="recherche-rapide-aide"
                  class="h-10 w-full rounded-md border border-white/15 bg-white/5 pr-9 pl-9 text-[0.9375rem] text-white placeholder:text-ardoise-clair focus:border-white/40"
                />
                <kbd
                  class="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-white/20 px-1.5 text-xs text-ardoise-clair lg:block"
                  aria-hidden="true"
                >/</kbd>
              </div>
              <p id="recherche-rapide-aide" class="sr-only">
                {{ tr('Nom, entreprise, e-mail, téléphone ou référence. Raccourci : touche barre oblique.') }}
              </p>
            </form>
          </div>

          <!-- Écran bas : la liste défile ; le fondu du bas montre qu'il y a la suite. -->
          <nav
            :aria-label="tr('Back office')"
            class="px-3 py-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-8 lg:[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]"
          >
            <div v-for="group in groups" :key="group.label" class="mb-3 last:mb-0">
              <p class="px-3 pb-1 text-sm text-ardoise-clair" :class="whenCollapsed('lg:hidden')" aria-hidden="true">
                {{ group.label }}
              </p>
              <div v-if="collapsed" class="mx-2 mb-2 hidden border-t border-white/10 lg:block" aria-hidden="true" />
              <ul class="space-y-0.5" :aria-label="group.label">
                <li v-for="link in group.links" :key="link.to">
                  <NuxtLink
                    :to="link.to"
                    class="relative flex h-10 items-center gap-3 rounded-md px-3 font-medium transition-colors duration-150 lg:[@media(max-height:760px)]:h-9"
                    :class="[
                      isActive(link) ? 'bg-white/10 text-white' : 'text-ardoise-clair hover:bg-white/5 hover:text-white',
                      whenCollapsed('lg:justify-center lg:px-0'),
                    ]"
                    :title="collapsed ? link.label : undefined"
                    :aria-current="isActive(link) ? 'page' : undefined"
                  >
                    <span
                      v-if="isActive(link)"
                      class="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-action"
                      aria-hidden="true"
                    />
                    <component :is="link.icon" class="size-5 shrink-0" :stroke-width="1.75" aria-hidden="true" />
                    <span class="flex-1" :class="whenCollapsed('lg:sr-only')">{{ link.label }}</span>
                    <span
                      v-if="link.badge"
                      class="min-w-6 rounded-full bg-action px-1.5 text-center text-sm font-semibold text-encre"
                      :class="whenCollapsed('lg:absolute lg:top-0.5 lg:right-1.5 lg:min-w-5 lg:px-1 lg:text-xs')"
                    >
                      {{ link.badge }}<span class="sr-only">{{ ' ' + tr('à traiter') }}</span>
                    </span>
                  </NuxtLink>
                </li>
              </ul>
            </div>
          </nav>

          <!-- Bas du menu : réglages de la session -->
          <div class="shrink-0 space-y-0.5 border-t border-white/10 px-3 py-3">
            <ThemeToggle
              :label="tr('Mode sombre')"
              class="h-11 w-full rounded-md px-3 text-ardoise-clair hover:bg-white/10 hover:text-white [&>svg]:size-5"
              :class="collapsed ? 'lg:justify-center lg:px-0 lg:[&>[data-texte]]:sr-only lg:[&>svg]:hidden' : ''"
            />
            <AdminLanguageToggle
              class="h-11 w-full rounded-md px-3 text-ardoise-clair hover:bg-white/10 hover:text-white [&>svg]:size-5"
              :class="collapsed ? 'lg:justify-center lg:px-0 lg:[&>[data-texte]]:sr-only lg:[&>span:last-child]:hidden' : ''"
            />
            <button
              type="button"
              class="flex h-11 w-full items-center gap-3 rounded-md px-3 font-medium text-ardoise-clair transition-colors hover:bg-white/10 hover:text-white"
              :class="collapsed ? 'lg:justify-center lg:px-0' : ''"
              :title="collapsed ? tr('Se déconnecter') : undefined"
              @click="logout"
            >
              <LogOut class="size-5 shrink-0" :stroke-width="1.75" aria-hidden="true" />
              <span :class="whenCollapsed('lg:sr-only')">{{ tr('Se déconnecter') }}</span>
            </button>
          </div>
        </div>
      </aside>

      <div class="min-w-0">
        <!-- Barre du haut : la personne connectée, à droite -->
        <header class="hidden h-16 items-center justify-end px-10 lg:flex">
          <AdminUserMenu />
        </header>
        <main id="contenu-admin" tabindex="-1" class="min-w-0 px-5 py-8 outline-none sm:px-8 lg:px-10 lg:pt-0 lg:pb-10">
          <!-- Changement de langue : la page est recréée, avec ses textes dans la nouvelle langue. -->
          <div :key="langKey"><slot /></div>
        </main>
      </div>
    </div>

    <AdminToaster />
    <AdminConfirmDialog />

    <template #fallback>
      <div class="grid min-h-dvh place-items-center bg-brume text-ardoise" role="status">{{ tr('Chargement…') }}</div>
    </template>
  </ClientOnly>
</template>
