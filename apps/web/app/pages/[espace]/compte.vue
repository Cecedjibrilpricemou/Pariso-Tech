<script setup lang="ts">
import type { AdminSession } from '#shared/types/admin';
import { Copy, Download, KeyRound, Monitor, Smartphone } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Mon profil') });

const api = useAdminApi();
const toast = useToast();
const admin = useAdminStore();

interface Profile {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  pendingEmail: string | null;
  totpEnabled: boolean;
  /** « totp » : application d'authentification (propriétaire) ; « email » : code par e-mail. */
  secondFactor: 'totp' | 'email';
  lastLoginAt: string | null;
  passwordChangedAt: string;
  recoveryCodesLeft: number;
}
const profile = ref<Profile | null>(null);
const sessions = ref<AdminSession[]>([]);

async function loadSessions() {
  sessions.value = await api<AdminSession[]>('/admin/sessions');
}
/** Le menu en haut à droite affiche le même nom et la même photo. */
function applyProfile(next: Profile) {
  profile.value = next;
  identity.name = next.name ?? '';
  if (admin.me) {
    admin.me = {
      ...admin.me,
      email: next.email,
      name: next.name,
      avatarUrl: next.avatarUrl,
      recoveryCodesLeft: next.recoveryCodesLeft,
    };
  }
}
onMounted(async () => {
  try {
    const [loaded] = await Promise.all([api<Profile>('/admin/profile'), loadSessions()]);
    applyProfile(loaded);
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('Le profil n’a pas pu être chargé.')));
  }
});

// ─── Nom et photo ───
const identity = reactive({ name: '' });
const identitySaving = ref(false);
const photoInput = ref<HTMLInputElement | null>(null);

async function saveName() {
  identitySaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile', { method: 'PATCH', body: { name: identity.name } }));
    toast.success(tr('Nom enregistré.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    identitySaving.value = false;
  }
}

async function uploadPhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    toast.error(tr('La photo dépasse 5 Mo.'));
    return;
  }
  const body = new FormData();
  body.append('file', file);
  identitySaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile/avatar', { method: 'POST', body }));
    toast.success(tr('Photo enregistrée.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    identitySaving.value = false;
  }
}

async function removePhoto() {
  try {
    applyProfile(await api<Profile>('/admin/profile/avatar', { method: 'DELETE' }));
    toast.success(tr('Photo retirée.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

// ─── Code par e-mail (administrateurs autres que le propriétaire) ───
const byEmail = computed(() => profile.value?.secondFactor === 'email');
const codeLabel = computed(() => (byEmail.value ? tr('Code reçu par e-mail') : tr('Code à 6 chiffres')));
const CODE_DELAY_S = 60;
const codeCountdown = useCountdown();
const codeWait = codeCountdown.remaining;
const codeSending = ref(false);

/** Un seul code à la fois : le dernier reçu sert pour l'e-mail ou le mot de passe. */
async function sendCode() {
  if (codeSending.value || codeWait.value > 0) return;
  codeSending.value = true;
  try {
    await api('/admin/profile/code', { method: 'POST' });
    toast.success(tr('Code envoyé à {email}. Il est valable 10 minutes.', { email: profile.value?.email ?? '' }));
    codeCountdown.start(CODE_DELAY_S);
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    codeSending.value = false;
  }
}

// ─── Adresse e-mail ───
const mail = reactive({ newEmail: '', currentPassword: '', code: '' });
const mailSaving = ref(false);

async function requestEmailChange() {
  if (mail.code.length !== 6) {
    toast.error(tr('Saisissez le code à 6 chiffres.'));
    return;
  }
  mailSaving.value = true;
  try {
    applyProfile(await api<Profile>('/admin/profile/email', { method: 'POST', body: { ...mail } }));
    Object.assign(mail, { newEmail: '', currentPassword: '', code: '' });
    toast.success(tr('Lien envoyé. Ouvrez-le depuis la nouvelle adresse dans l’heure.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    mailSaving.value = false;
  }
}

async function cancelEmailChange() {
  try {
    applyProfile(await api<Profile>('/admin/profile/email', { method: 'DELETE' }));
    toast.success(tr('Changement annulé. Le lien envoyé ne fonctionne plus.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

// ─── Mot de passe ───
const pw = reactive({ currentPassword: '', newPassword: '', confirm: '', code: '' });
const pwSaving = ref(false);
const MIN = 12;

async function changePassword() {
  if (pw.newPassword.length < MIN) {
    toast.error(tr('Le nouveau mot de passe doit contenir au moins {n} caractères.', { n: MIN }));
    return;
  }
  if (pw.code.length !== 6) {
    toast.error(tr('Saisissez le code à 6 chiffres.'));
    return;
  }
  if (pw.newPassword !== pw.confirm) {
    toast.error(tr('Les deux nouveaux mots de passe ne sont pas identiques.'));
    return;
  }
  pwSaving.value = true;
  try {
    await api('/admin/password', {
      method: 'PATCH',
      body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword, code: pw.code },
    });
    Object.assign(pw, { currentPassword: '', newPassword: '', confirm: '', code: '' });
    toast.success(tr('Mot de passe changé. Les autres appareils ont été déconnectés.'));
    await loadSessions();
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    pwSaving.value = false;
  }
}

// ─── Codes de secours ───
const rc = reactive({ currentPassword: '', code: '' });
const rcSaving = ref(false);
/** Codes en clair : affichés une seule fois, jamais rechargés. */
const freshCodes = ref<string[]>([]);

async function generateRecoveryCodes() {
  if (rc.code.length !== 6) {
    toast.error(tr('Saisissez le code à 6 chiffres.'));
    return;
  }
  rcSaving.value = true;
  try {
    const { codes } = await api<{ codes: string[] }>('/admin/recovery-codes', { method: 'POST', body: { ...rc } });
    Object.assign(rc, { currentPassword: '', code: '' });
    freshCodes.value = codes;
    if (profile.value) applyProfile({ ...profile.value, recoveryCodesLeft: codes.length });
    toast.success(tr('Codes créés. Gardez-les maintenant : ils ne seront plus affichés.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    rcSaving.value = false;
  }
}

const codesText = computed(() =>
  [
    tr('Pariso Tech : codes de secours du back office'),
    profile.value?.email ?? '',
    tr('Chaque code ne sert qu’une fois.'),
    '',
    ...freshCodes.value,
    '',
  ].join('\n'),
);

async function copyCodes() {
  try {
    await navigator.clipboard.writeText(codesText.value);
    toast.success(tr('Codes copiés.'));
  } catch {
    toast.error(tr('La copie n’a pas fonctionné. Sélectionnez les codes à la main.'));
  }
}

function downloadCodes() {
  const url = URL.createObjectURL(new Blob([codesText.value], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pariso-tech-codes-de-secours.txt';
  a.click();
  URL.revokeObjectURL(url);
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
            : tr('Navigateur inconnu');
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
  try {
    await api(`/admin/sessions/${session.id}`, { method: 'DELETE' });
    sessions.value = sessions.value.filter((s) => s.id !== session.id);
    toast.success(`${device(session.userAgent).label} déconnecté.`);
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

async function revokeOthers() {
  try {
    const { closed } = await api<{ closed: number }>('/admin/sessions/revoke-others', { method: 'POST' });
    await loadSessions();
    toast.success(closed
      ? trn(closed, '{n} autre appareil déconnecté.', '{n} autres appareils déconnectés.')
      : tr('Aucun autre appareil n’était connecté.'));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}
</script>

<template>
  <div>
    <AdminPageHeader :title="tr('Mon profil')" :description="tr('Votre nom, votre photo et la sécurité de votre compte.')" />

    <!-- Carte d'identité -->
    <section v-if="profile" class="mb-6 flex flex-wrap items-center gap-5 rounded-2xl bg-encre p-6 text-white sm:p-8" :aria-label="tr('Compte connecté')">
      <AdminAvatar :name="profile.name" :email="profile.email" :src="profile.avatarUrl" :size="80" class="ring-4 ring-white/15" />
      <div class="min-w-0">
        <p class="truncate font-display text-2xl font-semibold">{{ profile.name || profile.email }}</p>
        <p v-if="profile.name" class="truncate text-ardoise-clair">{{ profile.email }}</p>
        <p class="mt-1 text-sm text-ardoise-clair">
          <template v-if="profile.lastLoginAt">{{ tr('Dernière connexion {ago}', { ago: formatAgo(profile.lastLoginAt) }) }}</template>
          <template v-else>{{ tr('Première connexion') }}</template>
          <template v-if="profile.secondFactor === 'email'">{{ tr(', code par e-mail à chaque connexion') }}</template>
          <template v-else-if="profile.totpEnabled">{{ tr(', validation en deux étapes active') }}</template>
        </p>
      </div>
    </section>

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-identite">
        <h2 id="titre-identite" class="text-xl">{{ tr('Nom et photo') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('Visibles seulement dans le back office.') }}</p>
        <div class="mt-5 flex flex-wrap items-center gap-4">
          <AdminAvatar :name="profile?.name" :email="profile?.email" :src="profile?.avatarUrl" :size="64" />
          <input ref="photoInput" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :aria-label="tr('Choisir une photo')" @change="uploadPhoto" />
          <AppButton variant="contour" :disabled="identitySaving" @click="photoInput?.click()">
            {{ profile?.avatarUrl ? tr('Changer la photo') : tr('Ajouter une photo') }}
          </AppButton>
          <button v-if="profile?.avatarUrl" type="button" class="font-medium underline underline-offset-4" @click="removePhoto">
            {{ tr('Retirer la photo') }}
          </button>
        </div>
        <p class="mt-2 text-sm text-ardoise">{{ tr('JPEG, PNG ou WebP, 5 Mo au plus. Recadrée en carré.') }}</p>
        <form class="mt-5 space-y-4" @submit.prevent="saveName">
          <div>
            <label for="profil-nom" class="block font-medium">{{ tr('Nom affiché') }}</label>
            <input id="profil-nom" v-model="identity.name" type="text" autocomplete="name" maxlength="80" class="champ mt-2" />
          </div>
          <AppButton type="submit" :disabled="identitySaving" class="disabled:opacity-40">{{ tr('Enregistrer le nom') }}</AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-email">
        <h2 id="titre-email" class="text-xl">{{ tr('Adresse e-mail') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          {{ tr('Elle sert à vous connecter. Un lien de confirmation part vers la nouvelle adresse, et l’ancienne est prévenue.') }}
        </p>
        <div v-if="profile?.pendingEmail" class="mt-5 rounded-xl bg-brume p-4">
          <p>
            {{ tr('En attente de confirmation :') }} <strong class="break-all">{{ profile.pendingEmail }}</strong>
          </p>
          <button type="button" class="mt-2 font-medium underline underline-offset-4" @click="cancelEmailChange">
            {{ tr('Annuler le changement') }}
          </button>
        </div>
        <form class="mt-5 space-y-4" @submit.prevent="requestEmailChange">
          <div>
            <label for="email-nouveau" class="block font-medium">{{ tr('Nouvelle adresse e-mail') }}</label>
            <input id="email-nouveau" v-model.trim="mail.newEmail" type="email" autocomplete="email" maxlength="254" required class="champ mt-2" />
          </div>
          <div>
            <label for="email-mdp" class="block font-medium">{{ tr('Mot de passe actuel') }}</label>
            <AdminPasswordInput id="email-mdp" v-model="mail.currentPassword" class="mt-2" />
          </div>
          <div v-if="byEmail" class="rounded-xl bg-brume p-4">
            <p class="text-[0.9375rem]">{{ tr('Recevez un code à 6 chiffres sur votre adresse e-mail actuelle, puis saisissez-le ci-dessous.') }}</p>
            <AppButton variant="contour" class="mt-3" :disabled="codeSending || codeWait > 0" @click="sendCode">
              {{ codeWait > 0 ? tr('Nouveau code dans {n} s', { n: codeWait }) : tr('Recevoir un code par e-mail') }}
            </AppButton>
          </div>
          <AdminCodeInput v-model="mail.code" :label="codeLabel" />
          <AppButton type="submit" :disabled="mailSaving" class="disabled:opacity-40">
            {{ mailSaving ? tr('Envoi…') : tr('Envoyer le lien de confirmation') }}
          </AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-mdp">
        <h2 id="titre-mdp" class="text-xl">{{ tr('Changer le mot de passe') }}</h2>
        <p v-if="profile" class="mt-1 text-[0.9375rem] text-ardoise">
          {{ tr('Dernier changement le {date}.', { date: formatDateTime(profile.passwordChangedAt, { timeStyle: undefined }) }) }}
        </p>
        <form class="mt-5 space-y-4" @submit.prevent="changePassword">
          <div>
            <label for="mdp-actuel" class="block font-medium">{{ tr('Mot de passe actuel') }}</label>
            <AdminPasswordInput id="mdp-actuel" v-model="pw.currentPassword" class="mt-2" />
          </div>
          <div>
            <label for="mdp-nouveau" class="block font-medium">{{ tr('Nouveau mot de passe') }}</label>
            <p id="mdp-nouveau-aide" class="mt-1 text-sm text-ardoise">{{ tr('Au moins {n} caractères. Une phrase facile à retenir convient bien.', { n: MIN }) }}</p>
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
            <label for="mdp-confirmation" class="block font-medium">{{ tr('Confirmer le nouveau mot de passe') }}</label>
            <AdminPasswordInput id="mdp-confirmation" v-model="pw.confirm" autocomplete="new-password" class="mt-2" />
          </div>
          <div v-if="byEmail" class="rounded-xl bg-brume p-4">
            <p class="text-[0.9375rem]">{{ tr('Recevez un code à 6 chiffres sur votre adresse e-mail actuelle, puis saisissez-le ci-dessous.') }}</p>
            <AppButton variant="contour" class="mt-3" :disabled="codeSending || codeWait > 0" @click="sendCode">
              {{ codeWait > 0 ? tr('Nouveau code dans {n} s', { n: codeWait }) : tr('Recevoir un code par e-mail') }}
            </AppButton>
          </div>
          <AdminCodeInput v-model="pw.code" :label="codeLabel" />
          <AppButton type="submit" :disabled="pwSaving" class="disabled:opacity-40">
            {{ pwSaving ? tr('Enregistrement…') : tr('Changer le mot de passe') }}
          </AppButton>
        </form>
      </section>

      <!-- Codes de secours : seulement avec l'application d'authentification (propriétaire) -->
      <section v-if="profile && !byEmail" class="rounded-2xl bg-surface p-6" aria-labelledby="titre-secours">
        <h2 id="titre-secours" class="flex items-center gap-2 text-xl">
          <KeyRound class="size-5 text-ardoise" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Codes de secours') }}
        </h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          {{ tr('Téléphone perdu ou changé ? Un code de secours remplace le code à 6 chiffres, une seule fois.') }}
        </p>
        <p
          v-if="profile && !freshCodes.length"
          class="mt-4 rounded-md px-4 py-3 text-[0.9375rem] font-medium"
          :class="profile.recoveryCodesLeft === 0 ? 'bg-brume text-erreur' : 'bg-brume'"
          role="status"
        >
          {{ profile.recoveryCodesLeft === 0
            ? tr('Vous n’avez aucun code de secours. Créez-en maintenant pour ne pas perdre l’accès.')
            : trn(profile.recoveryCodesLeft, 'Il vous reste {n} code de secours.', 'Il vous reste {n} codes de secours.') }}
        </p>

        <div v-if="freshCodes.length" class="mt-5">
          <p class="font-medium">{{ tr('Gardez ces codes en lieu sûr : ils ne seront plus affichés.') }}</p>
          <ul class="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-brume p-4 font-mono text-[0.9375rem] tracking-wider select-all" :aria-label="tr('Codes de secours')">
            <li v-for="c in freshCodes" :key="c">{{ c }}</li>
          </ul>
          <div class="mt-4 flex flex-wrap gap-3">
            <AppButton variant="contour" @click="copyCodes">
              <Copy class="size-4" :stroke-width="1.75" aria-hidden="true" />
              {{ tr('Copier') }}
            </AppButton>
            <AppButton variant="contour" @click="downloadCodes">
              <Download class="size-4" :stroke-width="1.75" aria-hidden="true" />
              {{ tr('Télécharger (.txt)') }}
            </AppButton>
            <AppButton @click="freshCodes = []">{{ tr('J’ai gardé mes codes') }}</AppButton>
          </div>
        </div>

        <form v-else class="mt-5 space-y-4" @submit.prevent="generateRecoveryCodes">
          <p v-if="profile && profile.recoveryCodesLeft > 0" class="text-sm text-ardoise">
            {{ tr('Créer de nouveaux codes annule les anciens.') }}
          </p>
          <div>
            <label for="secours-mdp" class="block font-medium">{{ tr('Mot de passe actuel') }}</label>
            <AdminPasswordInput id="secours-mdp" v-model="rc.currentPassword" class="mt-2" />
          </div>
          <AdminCodeInput v-model="rc.code" />
          <AppButton type="submit" :disabled="rcSaving" class="disabled:opacity-40">
            {{ rcSaving ? tr('Création…') : tr('Créer 10 codes de secours') }}
          </AppButton>
        </form>
      </section>

      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-appareils">
        <h2 id="titre-appareils" class="text-xl">{{ tr('Appareils connectés') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          {{ tr('Une session se ferme après 8 heures sans activité, et au plus tard après 7 jours.') }}
        </p>
        <ul class="mt-5 divide-y divide-trait">
          <li v-for="s in sessions" :key="s.id" class="flex items-center justify-between gap-4 py-4">
            <span class="flex min-w-0 items-center gap-3">
              <component :is="device(s.userAgent).mobile ? Smartphone : Monitor" class="size-6 shrink-0 text-ardoise" aria-hidden="true" />
              <span class="min-w-0">
                <span class="block font-medium">
                  {{ device(s.userAgent).label }}
                  <span v-if="s.current" class="ml-1 rounded-full bg-brume px-2 py-0.5 text-sm font-medium">{{ tr('Cet appareil') }}</span>
                </span>
                <span class="block text-sm text-ardoise">
                  {{ tr('Actif {ago}', { ago: formatAgo(s.lastUsedAt) }) }}<template v-if="s.ipAddress">{{ tr(', adresse IP {ip}', { ip: s.ipAddress }) }}</template>
                </span>
              </span>
            </span>
            <button
              v-if="!s.current"
              type="button"
              class="shrink-0 font-medium underline underline-offset-4"
              @click="revoke(s)"
            >
              {{ tr('Déconnecter') }}
            </button>
          </li>
        </ul>
        <AppButton v-if="sessions.length > 1" variant="contour" class="mt-4" @click="revokeOthers">
          {{ tr('Déconnecter les autres appareils') }}
        </AppButton>
      </section>
    </div>
  </div>
</template>
