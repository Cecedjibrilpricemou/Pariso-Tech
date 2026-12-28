<script setup lang="ts">
import type { AdminAccount } from '#shared/types/admin';
import { ShieldCheck, UserPlus, Users, X } from '@lucide/vue';

/**
 * Administrateurs du back office : réservé au propriétaire.
 * Inviter une personne, choisir ses rubriques, la bloquer ou la supprimer.
 */
definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Administrateurs') });

const api = useAdminApi();
const base = useAdminBase();
const toast = useToast();
const confirm = useConfirm();

const accounts = ref<AdminAccount[]>([]);
const loaded = ref(false);
const loadFailed = ref(false);

async function load() {
  try {
    accounts.value = await api<AdminAccount[]>('/admin/accounts');
    loadFailed.value = false;
  } catch (e) {
    loadFailed.value = true;
    toast.error(apiErrorMessage(e, tr('La liste des administrateurs n’a pas pu être chargée.')));
  } finally {
    loaded.value = true;
  }
}
onMounted(load);

/** Remplace un compte dans la liste après une action. */
function replace(next: AdminAccount) {
  accounts.value = accounts.value.map((a) => (a.id === next.id ? next : a));
}
const who = (a: AdminAccount) => a.name?.trim() || a.email;

// ─── Invitation ───
const inviting = ref(false);
const invite = reactive({ email: '', name: '', permissions: [] as string[], currentPassword: '', code: '' });
const inviteSaving = ref(false);
const emailInput = ref<HTMLInputElement | null>(null);

async function openInvite() {
  inviting.value = true;
  await nextTick();
  emailInput.value?.focus();
}
function resetInvite() {
  Object.assign(invite, { email: '', name: '', permissions: [], currentPassword: '', code: '' });
}

async function sendInvite() {
  if (!invite.permissions.length) {
    toast.error(tr('Cochez au moins une rubrique.'), tr('Formulaire incomplet'));
    return;
  }
  if (!/^\d{6}$/.test(invite.code)) {
    toast.error(tr('Saisissez le code à 6 chiffres de votre application.'), tr('Formulaire incomplet'));
    return;
  }
  inviteSaving.value = true;
  try {
    const created = await api<AdminAccount>('/admin/accounts', {
      method: 'POST',
      body: {
        email: invite.email,
        name: invite.name.trim() || undefined,
        permissions: invite.permissions,
        // Adresse de connexion donnée à la personne une fois son mot de passe choisi (jamais dans l'e-mail).
        loginPath: `${base.value}/connexion`,
        currentPassword: invite.currentPassword,
        code: invite.code,
      },
    });
    accounts.value = [...accounts.value, created];
    toast.success(tr('Invitation envoyée à {email}. Le lien est valable 48 heures.', { email: created.email }), tr('Invitation envoyée'));
    resetInvite();
    inviting.value = false;
  } catch (e) {
    invite.code = '';
    toast.error(apiErrorMessage(e, tr('L’invitation n’a pas pu être envoyée.')));
  } finally {
    inviteSaving.value = false;
  }
}

// ─── Droits ───
const editingId = ref<string | null>(null);
const editPermissions = ref<string[]>([]);
const editSaving = ref(false);

function startEdit(a: AdminAccount) {
  editingId.value = a.id;
  editPermissions.value = [...a.permissions];
}
async function saveEdit(a: AdminAccount) {
  editSaving.value = true;
  try {
    replace(
      await api<AdminAccount>(`/admin/accounts/${a.id}/permissions`, {
        method: 'PATCH',
        body: { permissions: editPermissions.value },
      }),
    );
    editingId.value = null;
    toast.success(tr('Droits de {name} enregistrés. Ils comptent tout de suite.', { name: who(a) }));
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('Les droits n’ont pas pu être enregistrés.')));
  } finally {
    editSaving.value = false;
  }
}

// ─── Actions sur un compte ───
const busyId = ref<string | null>(null);
async function act(a: AdminAccount, run: () => Promise<void>) {
  busyId.value = a.id;
  try {
    await run();
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    busyId.value = null;
  }
}

const resend = (a: AdminAccount) =>
  act(a, async () => {
    replace(await api<AdminAccount>(`/admin/accounts/${a.id}/invitation`, { method: 'POST' }));
    toast.success(tr('Nouvelle invitation envoyée à {email}. L’ancien lien ne marche plus.', { email: a.email }), tr('Invitation renvoyée'));
  });

async function disable(a: AdminAccount) {
  const ok = await confirm({
    title: `Bloquer ${who(a)} ?`,
    message: tr('La personne est déconnectée de tous ses appareils et ne peut plus se connecter. Vous pourrez la débloquer.'),
    confirmLabel: tr('Bloquer'),
    danger: true,
  });
  if (!ok) return;
  await act(a, async () => {
    replace(await api<AdminAccount>(`/admin/accounts/${a.id}/disable`, { method: 'POST' }));
    toast.success(tr('{name} est bloqué et déconnecté.', { name: who(a) }), tr('Compte bloqué'));
  });
}

const enable = (a: AdminAccount) =>
  act(a, async () => {
    replace(await api<AdminAccount>(`/admin/accounts/${a.id}/enable`, { method: 'POST' }));
    toast.success(tr('{name} peut de nouveau se connecter.', { name: who(a) }), tr('Compte débloqué'));
  });

async function remove(a: AdminAccount) {
  const invited = a.status === 'INVITED';
  const ok = await confirm({
    title: invited ? tr('Annuler l’invitation de {email} ?', { email: a.email }) : tr('Supprimer le compte de {name} ?', { name: who(a) }),
    message: invited
      ? tr('Le lien envoyé ne marchera plus.')
      : tr('Le compte est supprimé pour de bon. Ses actions restent dans le journal d’activité.'),
    confirmLabel: invited ? tr('Annuler l’invitation') : tr('Supprimer'),
    cancelLabel: tr('Garder'),
    danger: true,
  });
  if (!ok) return;
  await act(a, async () => {
    await api(`/admin/accounts/${a.id}`, { method: 'DELETE' });
    accounts.value = accounts.value.filter((x) => x.id !== a.id);
    toast.success(invited ? tr('Invitation annulée.') : tr('Compte de {name} supprimé.', { name: who(a) }));
  });
}

/** Boutons des comptes : plus petits que les boutons de page. */
const small =
  'inline-flex h-9 items-center rounded-md border border-trait px-3 text-[0.9375rem] font-medium hover:border-nuit disabled:opacity-40';
const danger = `${small} text-erreur hover:border-erreur`;

const STATUS: Record<AdminAccount['status'], { label: string; class: string }> = {
  ACTIVE: { label: tr('Actif'), class: 'bg-brume text-nuit' },
  INVITED: { label: tr('Invitation envoyée'), class: 'bg-action/20 text-nuit' },
  DISABLED: { label: tr('Bloqué'), class: 'border border-trait text-ardoise' },
};

function detail(a: AdminAccount) {
  if (a.status === 'INVITED') {
    if (!a.invitationExpires) return tr('Invitation envoyée');
    return new Date(a.invitationExpires).getTime() < Date.now()
      ? tr('Lien expiré : renvoyez l’invitation')
      : tr('Lien valable jusqu’au {date}', { date: formatDateTime(a.invitationExpires) });
  }
  return a.lastLoginAt ? tr('Dernière connexion {ago}', { ago: formatAgo(a.lastLoginAt) }) : tr('Jamais connecté');
}
const ordered = computed(() =>
  [...accounts.value].sort((x, y) => (x.role === 'OWNER' ? -1 : y.role === 'OWNER' ? 1 : x.createdAt.localeCompare(y.createdAt))),
);
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Administrateurs')"
      :description="tr('Invitez des personnes et choisissez les rubriques qu’elles voient. Vous seul créez, bloquez et supprimez les comptes.')"
    >
      <template v-if="!inviting" #actions>
        <AppButton class="gap-2" @click="openInvite">
          <UserPlus class="size-5" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Inviter un administrateur') }}
        </AppButton>
      </template>
    </AdminPageHeader>
    <AdminAccountsTabs />

    <!-- Invitation -->
    <section v-if="inviting" aria-labelledby="titre-invitation" class="mb-8 rounded-2xl bg-surface p-6 sm:p-8">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 id="titre-invitation" class="text-xl">{{ tr('Inviter un administrateur') }}</h2>
          <p class="mt-1 text-ardoise">
            {{ tr('La personne reçoit un lien par e-mail, valable 48 heures, pour choisir son mot de passe.') }}
          </p>
        </div>
        <button
          type="button"
          class="grid size-10 shrink-0 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit"
          :aria-label="tr('Fermer l’invitation')"
          @click="inviting = false"
        >
          <X class="size-5" aria-hidden="true" />
        </button>
      </div>

      <form class="mt-6 space-y-8" @submit.prevent="sendInvite">
        <div class="grid gap-5 sm:grid-cols-2">
          <div>
            <label for="invitation-email" class="block font-medium">{{ tr('Adresse e-mail') }}</label>
            <input
              id="invitation-email"
              ref="emailInput"
              v-model.trim="invite.email"
              type="email"
              autocomplete="off"
              maxlength="254"
              required
              class="champ mt-2"
            />
          </div>
          <div>
            <label for="invitation-nom" class="block font-medium">{{ tr('Nom') }} <span class="font-normal text-ardoise">{{ tr('(facultatif)') }}</span></label>
            <input id="invitation-nom" v-model="invite.name" type="text" autocomplete="off" maxlength="80" class="champ mt-2" />
          </div>
        </div>

        <div>
          <h3 class="mb-3 text-lg">{{ tr('Rubriques ouvertes') }}</h3>
          <AdminPermissionPicker id="invitation-droit" v-model="invite.permissions" />
        </div>

        <div class="rounded-xl border border-trait p-5">
          <h3 class="flex items-center gap-2 text-lg">
            <ShieldCheck class="size-5" :stroke-width="1.75" aria-hidden="true" />
            {{ tr('Confirmez que c’est bien vous') }}
          </h3>
          <div class="mt-4 grid gap-5 lg:grid-cols-2 lg:items-end">
            <div>
              <label for="invitation-mdp" class="block font-medium">{{ tr('Votre mot de passe') }}</label>
              <AdminPasswordInput id="invitation-mdp" v-model="invite.currentPassword" class="mt-2" />
            </div>
            <AdminCodeInput v-model="invite.code" :label="tr('Code de votre application')" />
          </div>
        </div>

        <div class="flex flex-wrap gap-3">
          <AppButton type="submit" :disabled="inviteSaving" class="disabled:opacity-40">
            {{ inviteSaving ? tr('Envoi…') : tr('Envoyer l’invitation') }}
          </AppButton>
          <AppButton variant="contour" @click="inviting = false">{{ tr('Annuler') }}</AppButton>
        </div>
      </form>
    </section>

    <!-- Liste -->
    <p v-if="!loaded" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>
    <AdminEmptyState
      v-else-if="loadFailed"
      :icon="Users"
      :title="tr('Liste indisponible')"
      :text="tr('Vérifiez votre connexion, puis réessayez.')"
    >
      <AppButton variant="contour" @click="load">{{ tr('Réessayer') }}</AppButton>
    </AdminEmptyState>
    <ul v-else class="space-y-3" :aria-label="tr('Comptes du back office')">
      <li v-for="a in ordered" :key="a.id" class="rounded-2xl bg-surface p-5 sm:p-6" :data-compte="a.email">
        <div class="flex flex-wrap items-start gap-4">
          <AdminAvatar :name="a.name" :email="a.email" :src="a.avatarUrl" :size="44" class="shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="truncate font-display text-lg font-semibold">{{ who(a) }}</span>
              <span
                v-if="a.role === 'OWNER'"
                class="inline-flex h-7 items-center rounded-full bg-nuit px-2.5 text-sm font-medium text-inverse"
              >{{ tr('Propriétaire') }}</span>
              <span
                v-else
                class="inline-flex h-7 items-center rounded-full px-2.5 text-sm font-medium"
                :class="STATUS[a.status].class"
              >{{ STATUS[a.status].label }}</span>
            </p>
            <p v-if="a.name" class="truncate text-[0.9375rem] text-ardoise">{{ a.email }}</p>
            <p class="mt-1 text-sm text-ardoise">{{ detail(a) }}</p>

            <p v-if="a.role === 'OWNER'" class="mt-3 text-[0.9375rem] font-medium">{{ tr('Accès à tout le back office') }}</p>
            <ul v-else-if="editingId !== a.id" class="mt-3 flex flex-wrap gap-1.5" :aria-label="tr('Rubriques ouvertes')">
              <li
                v-for="p in a.permissions"
                :key="p"
                class="rounded-full border border-trait px-2.5 py-0.5 text-sm"
              >{{ PERMISSION_LABELS[p as Permission] ?? p }}</li>
              <li v-if="!a.permissions.length" class="text-sm font-medium text-erreur">{{ tr('Aucune rubrique') }}</li>
            </ul>
          </div>

          <div v-if="a.role !== 'OWNER' && editingId !== a.id" class="flex flex-wrap gap-2 sm:justify-end">
            <template v-if="a.status === 'INVITED'">
              <button type="button" :class="small" :disabled="busyId === a.id" @click="resend(a)">{{ tr('Renvoyer l’invitation') }}</button>
              <button type="button" :class="small" @click="startEdit(a)">{{ tr('Modifier les droits') }}</button>
              <button type="button" :class="danger" :disabled="busyId === a.id" @click="remove(a)">
                {{ tr('Annuler l’invitation') }}
              </button>
            </template>
            <template v-else-if="a.status === 'ACTIVE'">
              <button type="button" :class="small" @click="startEdit(a)">{{ tr('Modifier les droits') }}</button>
              <button type="button" :class="small" :disabled="busyId === a.id" @click="disable(a)">{{ tr('Bloquer') }}</button>
              <button type="button" :class="danger" :disabled="busyId === a.id" @click="remove(a)">
                {{ tr('Supprimer') }}
              </button>
            </template>
            <template v-else>
              <button type="button" :class="small" :disabled="busyId === a.id" @click="enable(a)">{{ tr('Débloquer') }}</button>
              <button type="button" :class="danger" :disabled="busyId === a.id" @click="remove(a)">
                {{ tr('Supprimer') }}
              </button>
            </template>
          </div>
        </div>

        <!-- Modifier les droits -->
        <form v-if="editingId === a.id" class="mt-5 border-t border-trait pt-5" @submit.prevent="saveEdit(a)">
          <AdminPermissionPicker :id="`droit-${a.id}`" v-model="editPermissions" />
          <div class="mt-5 flex flex-wrap gap-3">
            <AppButton type="submit" :disabled="editSaving" class="disabled:opacity-40">
              {{ editSaving ? tr('Enregistrement…') : tr('Enregistrer les droits') }}
            </AppButton>
            <AppButton variant="contour" @click="editingId = null">{{ tr('Annuler') }}</AppButton>
          </div>
        </form>
      </li>
    </ul>
  </div>
</template>
