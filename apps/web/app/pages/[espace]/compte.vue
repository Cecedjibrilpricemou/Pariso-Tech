<script setup lang="ts">
import type { AdminSession } from '#shared/types/admin';
import { Monitor, Smartphone } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: 'Mon profil' });

const api = useAdminApi();
const admin = useAdminStore();

interface Profile {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  pendingEmail: string | null;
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
/** Le menu en haut à droite affiche le même nom et la même photo. */
function applyProfile(next: Profile) {
  profile.value = next;
  identity.name = next.name ?? '';
  if (admin.me) admin.me = { ...admin.me, email: next.email, name: next.name, avatarUrl: next.avatarUrl };
}
onMounted(async () => {
  try {
    const [loaded] = await Promise.all([api<Profile>('/admin/profile'), loadSessions()]);
    applyProfile(loaded);
  } catch (e) {
    sessionsMessage.value = apiErrorMessage(e, 'Le profil n’a pas pu être chargé.');
  }
});

// ─── Nom et photo ───
const identity = reactive({ name: '' });
const identityError = ref('');
const identityMessage = ref('');
const identitySaving = ref(false);
const photoInput = ref<HTMLInputElement | null>(null);

async function saveName() {
  identityError.value = '';
  identityMessage.value = '';
  identitySaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile', { method: 'PATCH', body: { name: identity.name } }));
    identityMessage.value = 'Nom enregistré.';
  } catch (e) {
    identityError.value = apiErrorMessage(e);
  } finally {
    identitySaving.value = false;
  }
}

async function uploadPhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  identityError.value = '';
  identityMessage.value = '';
  if (file.size > 5 * 1024 * 1024) {
    identityError.value = 'La photo dépasse 5 Mo.';
    return;
  }
  const body = new FormData();
  body.append('file', file);
  identitySaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile/avatar', { method: 'POST', body }));
    identityMessage.value = 'Photo enregistrée.';
  } catch (e) {
    identityError.value = apiErrorMessage(e);
  } finally {
    identitySaving.value = false;
  }
}

async function removePhoto() {
  identityError.value = '';
  identityMessage.value = '';
  try {
    applyProfile(await api<Profile>('/admin/profile/avatar', { method: 'DELETE' }));
    identityMessage.value = 'Photo retirée.';
  } catch (e) {
    identityError.value = apiErrorMessage(e);
  }
}

// ─── Adresse e-mail ───
const mail = reactive({ newEmail: '', currentPassword: '', code: '' });
const mailError = ref('');
const mailMessage = ref('');
const mailSaving = ref(false);

async function requestEmailChange() {
  mailError.value = '';
  mailMessage.value = '';
  if (mail.code.length !== 6) {
    mailError.value = 'Saisissez le code à 6 chiffres.';
    return;
  }
  mailSaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile/email', { method: 'POST', body: { ...mail } }));
    Object.assign(mail, { newEmail: '', currentPassword: '', code: '' });
    mailMessage.value = 'Lien envoyé. Ouvrez-le depuis la nouvelle adresse dans l’heure.';
  } catch (e) {
    mailError.value = apiErrorMessage(e);
  } finally {
    mailSaving.value = false;
  }
}

async function cancelEmailChange() {
  mailError.value = '';
  try {
    applyProfile(await api<Profile>('/admin/profile/email', { method: 'DELETE' }));
    mailMessage.value = 'Changement annulé. Le lien envoyé ne fonctionne plus.';
  } catch (e) {
    mailError.value = apiErrorMessage(e);
  }
}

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
  if (pw.code.length !== 6) {
    pwError.value = 'Saisissez le code à 6 chiffres.';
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
      body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword, code: pw.code },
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
    <AdminPageHeader title="Mon profil" description="Votre nom, votre photo et la sécurité de votre compte." />

    <!-- Carte d'identité -->
    <section v-if="profile" class="mb-6 flex flex-wrap items-center gap-5 rounded-2xl bg-nuit p-6 text-white sm:p-8" aria-label="Compte connecté">
      <AdminAvatar :name="profile.name" :email="profile.email" :src="profile.avatarUrl" :size="80" class="ring-4 ring-white/15" />
      <div class="min-w-0">
        <p class="truncate font-display text-2xl font-semibold">{{ profile.name || profile.email }}</p>
        <p v-if="profile.name" class="truncate text-ardoise-clair">{{ profile.email }}</p>
        <p class="mt-1 text-sm text-ardoise-clair">
          <template v-if="profile.lastLoginAt">Dernière connexion {{ formatAgo(profile.lastLoginAt) }}</template>
          <template v-else>Première connexion</template>
          <template v-if="profile.totpEnabled">, validation en deux étapes active</template>
        </p>
      </div>
    </section>

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-identite">
        <h2 id="titre-identite" class="text-xl">Nom et photo</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">Visibles seulement dans le back office.</p>
        <div class="mt-5 flex flex-wrap items-center gap-4">
          <AdminAvatar :name="profile?.name" :email="profile?.email" :src="profile?.avatarUrl" :size="64" />
          <input ref="photoInput" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" aria-label="Choisir une photo" @change="uploadPhoto" />
          <AppButton variant="contour" :disabled="identitySaving" @click="photoInput?.click()">
            {{ profile?.avatarUrl ? 'Changer la photo' : 'Ajouter une photo' }}
          </AppButton>
          <button v-if="profile?.avatarUrl" type="button" class="font-medium underline underline-offset-4" @click="removePhoto">
            Retirer la photo
          </button>
        </div>
        <p class="mt-2 text-sm text-ardoise">JPEG, PNG ou WebP, 5 Mo au plus. Recadrée en carré.</p>
        <form class="mt-5 space-y-4" @submit.prevent="saveName">
          <div>
            <label for="profil-nom" class="block font-medium">Nom affiché</label>
            <input id="profil-nom" v-model="identity.name" type="text" autocomplete="name" maxlength="80" class="champ mt-2" />
          </div>
          <p v-if="identityError" role="alert" class="font-medium text-erreur">{{ identityError }}</p>
          <p v-else class="text-[0.9375rem]" role="status">{{ identityMessage }}</p>
          <AppButton type="submit" :disabled="identitySaving" class="disabled:opacity-40">Enregistrer le nom</AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-email">
        <h2 id="titre-email" class="text-xl">Adresse e-mail</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          Elle sert à vous connecter. Un lien de confirmation part vers la nouvelle adresse, et l’ancienne est prévenue.
        </p>
        <div v-if="profile?.pendingEmail" class="mt-5 rounded-xl bg-brume p-4">
          <p>
            En attente de confirmation : <strong class="break-all">{{ profile.pendingEmail }}</strong>
          </p>
          <button type="button" class="mt-2 font-medium underline underline-offset-4" @click="cancelEmailChange">
            Annuler le changement
          </button>
        </div>
        <form class="mt-5 space-y-4" @submit.prevent="requestEmailChange">
          <div>
            <label for="email-nouveau" class="block font-medium">Nouvelle adresse e-mail</label>
            <input id="email-nouveau" v-model.trim="mail.newEmail" type="email" autocomplete="email" maxlength="254" required class="champ mt-2" />
          </div>
          <div>
            <label for="email-mdp" class="block font-medium">Mot de passe actuel</label>
            <AdminPasswordInput id="email-mdp" v-model="mail.currentPassword" class="mt-2" />
          </div>
          <AdminCodeInput v-model="mail.code" :invalid="!!mailError" />
          <p v-if="mailError" role="alert" class="font-medium text-erreur">{{ mailError }}</p>
          <p v-else class="text-[0.9375rem]" role="status">{{ mailMessage }}</p>
          <AppButton type="submit" :disabled="mailSaving" class="disabled:opacity-40">
            {{ mailSaving ? 'Envoi…' : 'Envoyer le lien de confirmation' }}
          </AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-white p-6" aria-labelledby="titre-mdp">
        <h2 id="titre-mdp" class="text-xl">Changer le mot de passe</h2>
        <p v-if="profile" class="mt-1 text-[0.9375rem] text-ardoise">
          Dernier changement le {{ formatDateTime(profile.passwordChangedAt, { timeStyle: undefined }) }}.
        </p>
        <form class="mt-5 space-y-4" @submit.prevent="changePassword">
          <div>
            <label for="mdp-actuel" class="block font-medium">Mot de passe actuel</label>
            <AdminPasswordInput id="mdp-actuel" v-model="pw.currentPassword" class="mt-2" />
          </div>
          <div>
            <label for="mdp-nouveau" class="block font-medium">Nouveau mot de passe</label>
            <p id="mdp-nouveau-aide" class="mt-1 text-sm text-ardoise">Au moins {{ MIN }} caractères. Une phrase facile à retenir convient bien.</p>
            <AdminPasswordInput
              id="mdp-nouveau"
              v-model="pw.newPassword"
              autocomplete="new-password"
              :minlength="MIN"
              describedby="mdp-nouveau-aide"
              class="mt-2"
            />
          </div>
          <div>
            <label for="mdp-confirmation" class="block font-medium">Confirmer le nouveau mot de passe</label>
            <AdminPasswordInput id="mdp-confirmation" v-model="pw.confirm" autocomplete="new-password" class="mt-2" />
          </div>
          <AdminCodeInput v-model="pw.code" :invalid="!!pwError" />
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
