<script setup lang="ts">
import type { AdminUser } from '~/stores/admin';
import { ShieldCheck } from '@lucide/vue';

/**
 * Connexion en deux étapes : mot de passe, puis code à 6 chiffres de
 * l'application d'authentification (QR code à scanner la première fois).
 */
definePageMeta({ layout: 'admin' });
useHead({ title: 'Connexion' });

const route = useRoute();
const base = useAdminBase();
const admin = useAdminStore();

type Step = 'password' | 'totp' | 'totp_setup';
const step = ref<Step>('password');
const email = ref('');
const password = ref('');
const code = ref('');
const setup = ref<{ qrCode: string; secret: string } | null>(null);
const error = ref('');
const pending = ref(false);
const heading = ref<HTMLElement | null>(null);
const codeInput = ref<{ clear: () => void; focus: () => void } | null>(null);

const notice = computed(() => (route.query.expiree ? 'Votre session a expiré. Reconnectez-vous.' : ''));

/** Retour à la page demandée, seulement si elle est dans le back office. */
const destination = computed(() => {
  const retour = typeof route.query.retour === 'string' ? route.query.retour : '';
  return retour === base.value || retour.startsWith(`${base.value}/`) ? retour : base.value;
});

onMounted(async () => {
  await admin.fetchMe();
  if (admin.me) await navigateTo(destination.value, { replace: true });
});

async function goTo(next: Step) {
  step.value = next;
  code.value = '';
  if (next === 'totp_setup') {
    setup.value = await $fetch<{ qrCode: string; secret: string }>('/api/auth/totp/setup');
  }
  await nextTick();
  heading.value?.focus();
}

async function run(action: () => Promise<void>) {
  error.value = '';
  pending.value = true;
  try {
    await action();
  } catch (e) {
    error.value = apiErrorMessage(e, 'La connexion n’a pas abouti. Vérifiez votre réseau et réessayez.');
  } finally {
    pending.value = false;
  }
}

const submitPassword = () =>
  run(async () => {
    const { next } = await $fetch<{ next: 'totp' | 'totp_setup' }>('/api/auth/login', {
      method: 'POST',
      body: { email: email.value.trim(), password: password.value },
    });
    password.value = '';
    await goTo(next);
  });

async function submitCode() {
  if (pending.value || code.value.length !== 6) return;
  await run(async () => {
    const endpoint = step.value === 'totp_setup' ? '/api/auth/totp/setup' : '/api/auth/totp';
    admin.me = await $fetch<AdminUser>(endpoint, { method: 'POST', body: { code: code.value } });
    await navigateTo(destination.value, { replace: true });
  });
  // Code refusé : on vide les cases pour une nouvelle saisie.
  if (error.value) codeInput.value?.clear();
}

function restart() {
  error.value = '';
  setup.value = null;
  goTo('password');
}

/** Clé lisible pour la saisie à la main : groupes de 4 caractères. */
const secretGroups = computed(() => setup.value?.secret.match(/.{1,4}/g)?.join(' ') ?? '');
</script>

<template>
  <div class="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <!-- Panneau d'accueil (ordinateur) -->
    <div class="sur-fond-sombre hidden flex-col justify-between gap-10 bg-nuit p-10 text-white lg:flex xl:p-14">
      <div class="flex items-center gap-3">
        <AppLogo tone="light" :with-name="false" />
        <span class="leading-tight">
          <span class="block font-display font-semibold">Pariso Tech</span>
          <span class="block text-sm text-ardoise-clair">Back office</span>
        </span>
      </div>

      <div>
        <div class="relative aspect-[4/3] max-w-xl overflow-hidden rounded-bloc">
          <img
            src="/images/back-office/connexion-960.webp"
            srcset="/images/back-office/connexion-640.webp 640w, /images/back-office/connexion-960.webp 960w"
            sizes="(min-width: 1280px) 576px, 40vw"
            width="960"
            height="720"
            alt=""
            class="absolute inset-0 size-full object-cover"
          />
        </div>
        <p class="mt-10 max-w-md font-display text-3xl leading-tight font-semibold xl:text-4xl">
          Les demandes, les contenus et les photos du site, au même endroit.
        </p>
      </div>

      <p class="flex items-center gap-3 text-[0.9375rem] text-ardoise-clair">
        <ShieldCheck class="size-5 shrink-0" :stroke-width="1.75" aria-hidden="true" />
        Connexion protégée par un code à 6 chiffres, à chaque fois.
      </p>
    </div>

    <div class="grid place-items-center px-5 py-12">
      <div class="w-full max-w-md">
        <div class="mb-8 flex items-center justify-center gap-3 lg:hidden">
          <AppLogo :with-name="false" />
          <span class="leading-tight">
            <span class="block font-display font-semibold">Pariso Tech</span>
            <span class="block text-sm text-ardoise">Back office</span>
          </span>
        </div>

        <div class="rounded-2xl bg-white p-7 shadow-[0_1px_2px_rgb(10_26_51/0.06)] sm:p-9">
          <p v-if="notice && step === 'password'" class="mb-6 rounded-md bg-brume px-4 py-3 text-[0.9375rem]" role="status">
            {{ notice }}
          </p>

          <!-- Étape 1 -->
          <form v-if="step === 'password'" class="space-y-5" @submit.prevent="submitPassword">
            <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">Connexion</h1>
            <div>
              <label for="admin-email" class="block font-medium">Adresse e-mail</label>
              <input
                id="admin-email"
                v-model="email"
                type="email"
                autocomplete="username"
                required
                maxlength="254"
                class="champ mt-2"
              />
            </div>
            <div>
              <label for="admin-password" class="block font-medium">Mot de passe</label>
              <input
                id="admin-password"
                v-model="password"
                type="password"
                autocomplete="current-password"
                required
                maxlength="128"
                class="champ mt-2"
              />
            </div>
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || !email || !password">
              {{ pending ? 'Vérification…' : 'Continuer' }}
            </AppButton>
          </form>

          <!-- Étape 2 : code -->
          <form v-else class="space-y-5" @submit.prevent="submitCode">
            <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">
              {{ step === 'totp_setup' ? 'Activez la vérification en deux étapes' : 'Code de vérification' }}
            </h1>

            <template v-if="step === 'totp_setup'">
              <ol class="list-decimal space-y-2 pl-5 text-[0.9375rem]">
                <li>Ouvrez votre application d’authentification (Google Authenticator, Microsoft Authenticator…).</li>
                <li>Ajoutez un compte en scannant ce QR code.</li>
                <li>Saisissez le code à 6 chiffres qu’elle affiche.</li>
              </ol>
              <div v-if="setup" class="flex flex-col items-center gap-3 rounded-xl bg-brume p-5">
                <img :src="setup.qrCode" width="200" height="200" alt="QR code à scanner avec l’application" class="rounded-md bg-white" />
                <p class="text-center text-sm text-ardoise">
                  Pas d’appareil photo ? Saisissez cette clé :
                  <span class="mt-1 block font-mono text-[0.9375rem] tracking-wide break-all text-nuit select-all">{{ secretGroups }}</span>
                </p>
              </div>
            </template>
            <p v-else class="text-ardoise">Saisissez le code à 6 chiffres affiché par votre application d’authentification.</p>

            <AdminCodeInput
              ref="codeInput"
              v-model="code"
              :disabled="pending"
              :invalid="!!error"
              @input="error = ''"
              @complete="submitCode"
            />
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || code.length !== 6">
              {{ pending ? 'Vérification…' : 'Se connecter' }}
            </AppButton>
            <button type="button" class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4" @click="restart">
              Recommencer avec le mot de passe
            </button>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
