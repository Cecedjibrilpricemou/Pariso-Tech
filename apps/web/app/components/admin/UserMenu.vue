<script setup lang="ts">
import { ChevronDown, ExternalLink, LogOut, Settings, UserRound, Users } from '@lucide/vue';

/** Menu de la personne connectée, en haut à droite du back office. */
const admin = useAdminStore();
const base = useAdminBase();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
/** Le menu existe deux fois (barre du téléphone et barre de l'ordinateur) : un identifiant chacun. */
const menuId = `menu-profil-${useId()}`;

function close(focusTrigger = false) {
  open.value = false;
  if (focusTrigger) trigger.value?.focus();
}

function onDocumentClick(event: MouseEvent) {
  if (open.value && root.value && !root.value.contains(event.target as Node)) close();
}
function onKeydown(event: KeyboardEvent) {
  if (open.value && event.key === 'Escape') close(true);
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKeydown);
});

const route = useRoute();
watch(() => route.path, () => close());

const confirmLogout = useAdminLogout();
async function logout() {
  close();
  await confirmLogout();
}
</script>

<template>
  <div v-if="admin.me" ref="root" class="relative">
    <button
      ref="trigger"
      type="button"
      class="flex items-center gap-1.5 rounded-full py-1 pr-2 pl-1 hover:bg-white/10 lg:hover:bg-surface/80"
      :aria-expanded="open"
      aria-haspopup="true"
      :aria-controls="menuId"
      @click="open = !open"
    >
      <!-- Photo de profil, sinon une silhouette : le nom est dans le menu. -->
      <AdminAvatar v-if="admin.me.avatarUrl" :src="admin.me.avatarUrl" :size="36" class="ring-2 ring-white/40 lg:ring-0" />
      <span
        v-else
        class="grid size-9 place-items-center rounded-full bg-nuit text-inverse ring-2 ring-white/40 lg:ring-0"
        aria-hidden="true"
      >
        <UserRound class="size-5" :stroke-width="1.75" />
      </span>
      <ChevronDown class="size-4 text-ardoise-clair lg:text-ardoise" :stroke-width="2" aria-hidden="true" />
      <span class="sr-only">{{ tr('Menu du profil') }}</span>
    </button>

    <div
      v-show="open"
      :id="menuId"
      data-menu-profil
      class="absolute top-full right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-trait bg-surface text-nuit shadow-[0_12px_32px_-12px_rgb(10_26_51/0.25)]"
    >
      <div class="flex items-center gap-3 border-b border-trait p-4">
        <AdminAvatar :name="admin.me.name" :email="admin.me.email" :src="admin.me.avatarUrl" :size="44" />
        <span class="min-w-0 leading-tight">
          <span v-if="admin.me.name" class="block truncate font-semibold">{{ admin.me.name }}</span>
          <span class="block truncate text-sm text-ardoise">{{ admin.me.email }}</span>
        </span>
      </div>
      <nav :aria-label="tr('Profil')" class="p-1.5">
        <NuxtLink :to="`${base}/compte`" class="flex h-10 items-center gap-3 rounded-md px-3 font-medium hover:bg-brume">
          <UserRound class="size-5 text-ardoise" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Mon profil') }}
        </NuxtLink>
        <NuxtLink v-if="admin.can('settings')" :to="`${base}/parametres`" class="flex h-10 items-center gap-3 rounded-md px-3 font-medium hover:bg-brume">
          <Settings class="size-5 text-ardoise" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Paramètres') }}
        </NuxtLink>
        <NuxtLink v-if="admin.isOwner" :to="`${base}/administrateurs`" class="flex h-10 items-center gap-3 rounded-md px-3 font-medium hover:bg-brume">
          <Users class="size-5 text-ardoise" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Administrateurs') }}
        </NuxtLink>
        <a href="/" target="_blank" rel="noopener" class="flex h-10 items-center gap-3 rounded-md px-3 font-medium hover:bg-brume">
          <ExternalLink class="size-5 text-ardoise" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Voir le site') }}<span class="sr-only">{{ ' ' + tr('(nouvel onglet)') }}</span>
        </a>
        <div class="my-1 border-t border-trait" />
        <button type="button" class="flex h-10 w-full items-center gap-3 rounded-md px-3 font-medium text-erreur hover:bg-brume" @click="logout">
          <LogOut class="size-5" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Se déconnecter') }}
        </button>
      </nav>
    </div>
  </div>
</template>
