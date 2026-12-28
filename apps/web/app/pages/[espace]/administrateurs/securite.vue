<script setup lang="ts">
import type { AdminAccount } from '#shared/types/admin';
import { ShieldCheck, Smartphone } from '@lucide/vue';

/**
 * Sécurité des connexions : réservé au propriétaire. Un interrupteur exige
 * l'application d'authentification pour tous les administrateurs, à la
 * place du code reçu par e-mail.
 */
definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Sécurité') });

const api = useAdminApi();
const toast = useToast();

const requireTotp = ref<boolean | null>(null);
const members = ref<AdminAccount[]>([]);

async function load() {
  try {
    const [security, accounts] = await Promise.all([
      api<{ requireTotp: boolean }>('/admin/security'),
      api<AdminAccount[]>('/admin/accounts'),
    ]);
    requireTotp.value = security.requireTotp;
    members.value = accounts.filter((a) => a.role !== 'OWNER');
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('La sécurité des connexions n’a pas pu être chargée.')));
  }
}
onMounted(load);

const who = (a: AdminAccount) => a.name?.trim() || a.email;

// ─── Confirmation : mot de passe et code de l'application du propriétaire ───
type Pending = { kind: 'switch' } | { kind: 'reset'; account: AdminAccount };
const pending = ref<Pending | null>(null);
const form = reactive({ currentPassword: '', code: '' });
const saving = ref(false);
const ready = computed(() => form.currentPassword.length > 0 && /^\d{6}$/.test(form.code));

const confirmBox = ref<HTMLElement | null>(null);
async function ask(next: Pending) {
  Object.assign(form, { currentPassword: '', code: '' });
  pending.value = next;
  await nextTick();
  confirmBox.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  document.getElementById('securite-mdp')?.focus({ preventScroll: true });
}

async function confirmAction() {
  if (!pending.value || !ready.value) return;
  saving.value = true;
  try {
    if (pending.value.kind === 'switch') {
      const next = !requireTotp.value;
      const saved = await api<{ requireTotp: boolean }>('/admin/security', {
        method: 'PUT',
        body: { requireTotp: next, ...form },
      });
      requireTotp.value = saved.requireTotp;
      toast.success(
        saved.requireTotp
          ? tr('Chaque administrateur scannera un QR code à sa prochaine connexion.')
          : tr('Les administrateurs reçoivent de nouveau un code par e-mail.'),
        saved.requireTotp ? tr('Application exigée') : tr('Code par e-mail'),
      );
    } else {
      const account = pending.value.account;
      const updated = await api<AdminAccount>(`/admin/accounts/${account.id}/totp-reset`, { method: 'POST', body: { ...form } });
      members.value = members.value.map((a) => (a.id === updated.id ? updated : a));
      toast.success(tr('{name} scannera un nouveau QR code à sa prochaine connexion.', { name: who(account) }), tr('Application réinitialisée'));
    }
    pending.value = null;
  } catch (e) {
    toast.error(apiErrorMessage(e));
    form.code = '';
  } finally {
    saving.value = false;
  }
}

function status(a: AdminAccount) {
  if (a.status === 'INVITED') return { label: tr('Invitation pas encore acceptée'), done: false };
  if (requireTotp.value) {
    return a.totpEnabled
      ? { label: tr('Application configurée'), done: true }
      : { label: tr('Scannera le QR code à sa prochaine connexion'), done: false };
  }
  return { label: a.totpEnabled ? tr('Code par e-mail (application déjà configurée)') : tr('Code par e-mail'), done: false };
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Administrateurs')"
      :description="tr('Invitez des personnes et choisissez les rubriques qu’elles voient. Vous seul créez, bloquez et supprimez les comptes.')"
    />
    <AdminAccountsTabs />

    <p v-if="requireTotp === null" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <!-- Confirmation -->
    <form
      v-if="pending && requireTotp !== null"
      ref="confirmBox"
      class="mb-6 space-y-5 rounded-2xl border-2 border-nuit bg-surface p-6"
      aria-labelledby="titre-confirmation"
      @submit.prevent="confirmAction"
    >
      <div>
        <h2 id="titre-confirmation" class="text-xl">
          <template v-if="pending.kind === 'switch'">
            {{ requireTotp ? tr('Revenir au code par e-mail ?') : tr('Exiger l’application pour tous ?') }}
          </template>
          <template v-else>{{ tr('Réinitialiser l’application de {name} ?', { name: who(pending.account) }) }}</template>
        </h2>
        <p class="mt-1 text-[0.9375rem] text-ardoise">
          <template v-if="pending.kind === 'reset'">
            {{ tr('Ses appareils sont déconnectés et ses codes de secours effacés. Il scannera un nouveau QR code à sa prochaine connexion.') }}
          </template>
          <template v-else>{{ tr('Confirmez avec votre mot de passe et le code de votre application.') }}</template>
        </p>
      </div>
      <div>
        <label for="securite-mdp" class="block font-medium">{{ tr('Votre mot de passe') }}</label>
        <AdminPasswordInput id="securite-mdp" v-model="form.currentPassword" class="mt-2" />
      </div>
      <AdminCodeInput v-model="form.code" :label="tr('Code de votre application')" />
      <div class="flex flex-wrap gap-3">
        <AppButton type="submit" :disabled="saving || !ready" class="disabled:opacity-40">
          {{ saving ? tr('Enregistrement…') : tr('Confirmer') }}
        </AppButton>
        <AppButton variant="contour" @click="pending = null">{{ tr('Annuler') }}</AppButton>
      </div>
    </form>

    <div v-if="requireTotp !== null" class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-application">
        <div class="flex items-center gap-4">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-xl"
            :class="requireTotp ? 'bg-nuit text-inverse' : 'bg-brume text-ardoise'"
            aria-hidden="true"
          >
            <ShieldCheck class="size-5" :stroke-width="1.75" />
          </span>
          <h2 id="titre-application" class="min-w-0 flex-1 text-xl">{{ tr('Application d’authentification pour tous') }}</h2>
        </div>
        <p class="mt-4 text-ardoise">
          {{ tr('Activé, chaque administrateur se connecte avec le code de son application (Google Authenticator, Microsoft Authenticator…) au lieu du code par e-mail. À sa prochaine connexion, il scanne un QR code puis crée ses codes de secours depuis Mon profil.') }}
        </p>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-brume p-4">
          <p class="font-medium">
            {{ requireTotp ? tr('Activé : l’application est exigée.') : tr('Désactivé : code par e-mail.') }}
          </p>
          <button
            type="button"
            role="switch"
            :aria-checked="requireTotp"
            :aria-label="tr('Exiger l’application d’authentification pour tous les administrateurs')"
            class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors"
            :class="requireTotp ? 'bg-action' : 'bg-ardoise/40'"
            @click="ask({ kind: 'switch' })"
          >
            <span
              class="absolute left-1 size-5 rounded-full bg-white shadow-sm transition-transform duration-200"
              :class="requireTotp ? 'translate-x-5' : ''"
              aria-hidden="true"
            />
          </button>
        </div>
        <p class="mt-3 text-sm text-ardoise">{{ tr('Les sessions déjà ouvertes restent ouvertes jusqu’à leur fin normale.') }}</p>

      </section>

      <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-etat">
        <h2 id="titre-etat" class="text-xl">{{ tr('Où en sont les administrateurs') }}</h2>
        <ul v-if="members.length" class="mt-4 divide-y divide-trait">
          <li v-for="a in members" :key="a.id" class="flex flex-wrap items-center justify-between gap-3 py-3">
            <span class="flex min-w-0 items-center gap-3">
              <AdminAvatar :name="a.name" :email="a.email" :src="a.avatarUrl" :size="36" />
              <span class="min-w-0">
                <span class="block truncate font-medium">{{ who(a) }}</span>
                <span class="flex items-center gap-1.5 text-sm" :class="status(a).done ? 'text-succes' : 'text-ardoise'">
                  <Smartphone class="size-4 shrink-0" :stroke-width="1.75" aria-hidden="true" />
                  {{ status(a).label }}
                </span>
              </span>
            </span>
            <button
              v-if="a.totpEnabled"
              type="button"
              class="inline-flex h-9 items-center rounded-md border border-trait px-3 text-[0.9375rem] font-medium hover:border-nuit"
              @click="ask({ kind: 'reset', account: a })"
            >
              {{ tr('Réinitialiser') }}
            </button>
          </li>
        </ul>
        <p v-else class="mt-3 text-ardoise">{{ tr('Aucun autre administrateur pour l’instant.') }}</p>
        <p class="mt-4 text-sm text-ardoise">{{ tr('Téléphone perdu ou changé : « Réinitialiser » lui fait scanner un nouveau QR code.') }}</p>
      </section>
    </div>
  </div>
</template>
