<script setup lang="ts">
import type { AdminSession } from '#shared/types/admin';
import { Monitor, Smartphone } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Mon compte' });

const api = useAdminApi();

interface Profile {
  email: string;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  passwordChangedAt: string;
}
const profile = ref<Profile | null>(null);
const sessions = ref<AdminSession[]>([]);
const sessionsMessage = ref('');

async function loadSessions() {
  sessions.value = await api<AdminSession[]>('/admin/sessions');
}
onMounted(async () => {
  try {
    [profile.value] = await Promise.all([api<Profile>('/admin/profile'), loadSessions()]);
  } catch (e) {
    sessionsMessage.value = apiErrorMessage(e, 'Le compte n’a pas pu être chargé.');
  }
});

// ─── Mot de passe ───
const pw = reactive({ currentPassword: '', newPassword: '', confirm: '', code: '' });
const pwError = ref('');
const pwMessage = ref('');
const pwSaving = ref(false);
const MIN = 12;

async function changePassword() {
  pwError.value = '';
  pwMessage.value = '';
  if (pw.newPassword.length < MIN) {
    pwError.value = `Le nouveau mot de passe doit contenir au moins ${MIN} caractères.`;
    return;
  }
  if (pw.newPassword !== pw.confirm) {
    pwError.value = 'Les deux nouveaux mots de passe ne sont pas identiques.';
    return;
  }
  pwSaving.value = true;
  try {
    await api('/admin/password', {
      method: 'PATCH',
      body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword, code: pw.code.replace(/\s/g, '') },
    });
    Object.assign(pw, { currentPassword: '', newPassword: '', confirm: '', code: '' });
    pwMessage.value = 'Mot de passe changé. Les autres appareils ont été déconnectés.';
    await loadSessions();
  } catch (e) {
    pwError.value = apiErrorMessage(e);
  } finally {
    pwSaving.value = false;
  }
}

// ─── Appareils connectés ───
function device(userAgent: string | null) {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navigateur inconnu';
  const system = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iPhone ou iPad'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS/.test(ua)
          ? 'Mac'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return { label: system ? `${browser} sur ${system}` : browser, mobile: /Android|iPhone|iPad|Mobile/.test(ua) };
}

async function revoke(session: AdminSession) {
  sessionsMessage.value = '';
  try {
    await api(`/admin/sessions/${session.id}`, { method: 'DELETE' });
    sessions.value = sessions.value.filter((s) => s.id !== session.id);
    sessionsMessage.value = `${device(session.userAgent).label} déconnecté.`;
  } catch (e) {
    sessionsMessage.value = apiErrorMessage(e);
  }
}

async function revokeOthers() {
  sessionsMessage.value = '';
  try {
    const { closed } = await api<{ closed: number }>('/admin/sessions/revoke-others', { method: 'POST' });
    await loadSessions();
    sessionsMessage.value = closed
      ? `${closed} autre${closed > 1 ? 's' : ''} appareil${closed > 1 ? 's' : ''} déconnecté${closed > 1 ? 's' : ''}.`
      : 'Aucun autre appareil n’était connecté.';
  } catch (e) {
    sessionsMessage.value = apiErrorMessage(e);
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="Mon compte" :description="profile?.email" />

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-mdp">
        <h2 id="titre-mdp" class="text-xl">Changer le mot de passe</h2>
        <p v-if="profile" class="mt-1 text-[0.9375rem] text-ardoise">
          Dernier changement le {{ formatDateTime(profile.passwordChangedAt, { timeStyle: undefined }) }}.
        </p>
        <form class="mt-5 space-y-4" @submit.prevent="changePassword">
          <div>
            <label for="mdp-actuel" class="block font-medium">Mot de passe actuel</label>
            <input id="mdp-actuel" v-model="pw.currentPassword" type="password" autocomplete="current-password" required class="champ mt-2" />
          </div>
          <div>
            <label for="mdp-nouveau" class="block font-medium">Nouveau mot de passe</label>
            <p id="mdp-nouveau-aide" class="mt-1 text-sm text-ardoise">Au moins {{ MIN }} caractères. Une phrase facile à retenir convient bien.</p>
            <input
              id="mdp-nouveau"
              v-model="pw.newPassword"
              type="password"
              autocomplete="new-password"
              required
              :minlength="MIN"
              maxlength="128"
              aria-describedby="mdp-nouveau-aide"
              class="champ mt-2"
            />
          </div>
          <div>
            <label for="mdp-confirmation" class="block font-medium">Nouveau mot de passe, encore une fois</label>
            <input id="mdp-confirmation" v-model="pw.confirm" type="password" autocomplete="new-password" required class="champ mt-2" />
          </div>
          <div>
            <label for="mdp-code" class="block font-medium">Code à 6 chiffres</label>
            <p id="mdp-code-aide" class="mt-1 text-sm text-ardoise">Affiché par votre application d’authentification.</p>
            <input
              id="mdp-code"
              v-model="pw.code"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="7"
              required
              aria-describedby="mdp-code-aide"
              class="champ mt-2 max-w-48 tracking-[0.2em]"
            />
          </div>
          <p v-if="pwError" role="alert" class="font-medium text-erreur">{{ pwError }}</p>
          <p v-else class="text-[0.9375rem]" role="status">{{ pwMessage }}</p>
          <AppButton type="submit" :disabled="pwSaving" class="disabled:opacity-40">
            {{ pwSaving ? 'Enregistrement…' : 'Changer le mot de passe' }}
          </AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-appareils">
        <h2 id="titre-appareils" class="text-xl">Appareils connectés</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          Une session se ferme après 8 heures sans activité, et au plus tard après 7 jours.
        </p>
        <ul class="mt-5 divide-y divide-trait">
          <li v-for="s in sessions" :key="s.id" class="flex items-center justify-between gap-4 py-4">
            <span class="flex min-w-0 items-center gap-3">
              <component :is="device(s.userAgent).mobile ? Smartphone : Monitor" class="size-6 shrink-0 text-ardoise" aria-hidden="true" />
              <span class="min-w-0">
                <span class="block font-medium">
                  {{ device(s.userAgent).label }}
                  <span v-if="s.current" class="ml-1 rounded-full bg-brume px-2 py-0.5 text-sm font-medium">Cet appareil</span>
                </span>
                <span class="block text-sm text-ardoise">
                  Actif {{ formatAgo(s.lastUsedAt) }}<template v-if="s.ipAddress">, adresse IP {{ s.ipAddress }}</template>
                </span>
              </span>
            </span>
            <button
              v-if="!s.current"
              type="button"
              class="shrink-0 font-medium underline underline-offset-4"
              @click="revoke(s)"
            >
              Déconnecter
            </button>
          </li>
        </ul>
        <AppButton v-if="sessions.length > 1" variant="contour" class="mt-4" @click="revokeOthers">
          Déconnecter les autres appareils
        </AppButton>
        <p class="mt-3 text-[0.9375rem]" role="status">{{ sessionsMessage }}</p>
      </section>
    </div>
  </div>
</template>
