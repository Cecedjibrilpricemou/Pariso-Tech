<script setup lang="ts">
import type { AdminUser } from '~/stores/admin';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from '@lucide/vue';

/**
 * Connexion en deux étapes : mot de passe, puis code à 6 chiffres.
 * Propriétaire : code de l'application d'authentification (QR code à
 * scanner la première fois). Autres administrateurs : code reçu par e-mail.
 */
definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Connexion') });

const route = useRoute();
const base = useAdminBase();
const admin = useAdminStore();

type Step = 'password' | 'totp' | 'totp_setup' | 'recovery' | 'email_code' | 'forgot' | 'forgot_sent';
const step = ref<Step>('password');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const code = ref('');
const recoveryCode = ref('');
const setup = ref<{ qrCode: string; secret: string } | null>(null);
const error = ref('');
const pending = ref(false);
const heading = ref<HTMLElement | null>(null);
const codeInput = ref<{ clear: () => void; focus: () => void } | null>(null);

/** Code par e-mail : un nouvel envoi possible après 60 secondes. */
const RESEND_DELAY_S = 60;
const resendWait = useCountdown();
const resendIn = resendWait.remaining;
const resendNotice = ref('');
const startResendDelay = () => resendWait.start(RESEND_DELAY_S);

const notice = computed(() => (route.query.expiree ? tr('Votre session a expiré. Reconnectez-vous.') : ''));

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
  recoveryCode.value = '';
  resendNotice.value = '';
  if (next === 'email_code') startResendDelay();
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
    error.value = apiErrorMessage(e, tr('La connexion n’a pas abouti. Vérifiez votre réseau et réessayez.'));
  } finally {
    pending.value = false;
  }
}

const submitPassword = () =>
  run(async () => {
    const { next } = await $fetch<{ next: 'totp' | 'totp_setup' | 'email_code' }>('/api/auth/login', {
      method: 'POST',
      body: { email: email.value.trim(), password: password.value },
    });
    password.value = '';
    showPassword.value = false;
    await goTo(next);
  });

async function submitCode() {
  if (pending.value || code.value.length !== 6) return;
  await run(async () => {
    const endpoint =
      step.value === 'totp_setup' ? '/api/auth/totp/setup' : step.value === 'email_code' ? '/api/auth/email-code' : '/api/auth/totp';
    admin.me = await $fetch<AdminUser>(endpoint, { method: 'POST', body: { code: code.value } });
    await navigateTo(destination.value, { replace: true });
  });
  // Code refusé : on vide les cases pour une nouvelle saisie.
  if (error.value) codeInput.value?.clear();
}

/** Téléphone indisponible : un code de secours remplace le code à 6 chiffres. */
const recoveryReady = computed(() => recoveryCode.value.replace(/[\s-]/g, '').length === 10);

async function submitRecovery() {
  if (pending.value || !recoveryReady.value) return;
  await run(async () => {
    admin.me = await $fetch<AdminUser>('/api/auth/totp/recovery', {
      method: 'POST',
      body: { code: recoveryCode.value.trim() },
    });
    await navigateTo(destination.value, { replace: true });
  });
}

/** Code par e-mail pas reçu : un nouveau code remplace l'ancien. */
async function resendCode() {
  if (pending.value || resendIn.value > 0) return;
  resendNotice.value = '';
  await run(async () => {
    await $fetch('/api/auth/email-code/resend', { method: 'POST' });
    resendNotice.value = tr('Nouveau code envoyé. Seul le dernier code reçu fonctionne.');
    startResendDelay();
    codeInput.value?.clear();
  });
}

function useRecovery(on: boolean) {
  error.value = '';
  goTo(on ? 'recovery' : 'totp');
}

function restart() {
  error.value = '';
  setup.value = null;
  resendWait.stop();
  goTo('password');
}

/**
 * Mot de passe oublié : un lien part par e-mail si le compte existe. La
 * réponse est toujours la même, compte ou non. L'adresse de cette page est
 * rendue par l'API après le changement, jamais mise dans l'e-mail.
 */
const turnstileToken = ref('');
const turnstile = ref<{ reset: () => void; enabled: boolean } | null>(null);

function forgot() {
  error.value = '';
  password.value = '';
  goTo('forgot');
}

async function submitForgot() {
  if (pending.value || !email.value.trim()) return;
  if (turnstile.value?.enabled && !turnstileToken.value) {
    error.value = tr('Cochez la vérification anti-robot, puis réessayez.');
    return;
  }
  await run(async () => {
    await $fetch('/api/auth/password-reset/request', {
      method: 'POST',
      body: { email: email.value.trim(), loginPath: `${base.value}/connexion` },
      headers: turnstileToken.value ? { 'X-Turnstile-Token': turnstileToken.value } : undefined,
    });
    await goTo('forgot_sent');
  });
  turnstileToken.value = '';
  turnstile.value?.reset();
}

/** Clé lisible pour la saisie à la main : groupes de 4 caractères. */
const secretGroups = computed(() => setup.value?.secret.match(/.{1,4}/g)?.join(' ') ?? '');
</script>

<template>
  <div class="grid min-h-dvh lg:h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:overflow-hidden">
    <!-- Panneau d'accueil (ordinateur) : tient toujours dans la hauteur de l'écran -->
    <div class="sur-fond-sombre hidden min-h-0 flex-col gap-8 bg-encre p-8 text-white lg:flex xl:p-12">
      <div class="flex items-center gap-3">
        <AppLogo tone="light" :with-name="false" />
        <span class="leading-tight">
          <span class="block font-display font-semibold">Pariso Tech</span>
          <span class="block text-sm text-ardoise-clair">{{ tr('Back office') }}</span>
        </span>
      </div>

      <figure class="relative min-h-0 flex-1 overflow-hidden rounded-bloc">
        <img
          src="/images/back-office/connexion-960.webp"
          srcset="/images/back-office/connexion-640.webp 640w, /images/back-office/connexion-960.webp 960w"
          sizes="(min-width: 1280px) 576px, 40vw"
          width="960"
          height="720"
          alt=""
          class="absolute inset-0 size-full object-cover"
        />
        <div class="absolute inset-0 bg-linear-to-t from-nuit via-nuit/40 to-transparent" aria-hidden="true" />
        <figcaption class="absolute inset-x-0 bottom-0 p-7 xl:p-9">
          <p class="max-w-md font-display text-2xl leading-tight font-semibold xl:text-[2rem]">
            {{ tr('Les demandes, les contenus et les photos du site, au même endroit.') }}
          </p>
        </figcaption>
      </figure>

      <p class="flex items-center gap-3 text-[0.9375rem] text-ardoise-clair">
        <ShieldCheck class="size-5 shrink-0" :stroke-width="1.75" aria-hidden="true" />
        {{ tr('Connexion protégée par un code à 6 chiffres, à chaque fois.') }}
      </p>
    </div>

    <div class="grid place-items-center px-5 py-10 lg:overflow-y-auto">
      <div class="w-full max-w-md">
        <div class="mb-4 flex justify-end">
          <AdminLanguageToggle class="h-10 rounded-md px-3 text-[0.9375rem] text-ardoise hover:bg-surface hover:text-nuit" />
        </div>
        <div class="mb-8 flex items-center justify-center gap-3 lg:hidden">
          <AppLogo :with-name="false" />
          <span class="leading-tight">
            <span class="block font-display font-semibold">Pariso Tech</span>
            <span class="block text-sm text-ardoise">{{ tr('Back office') }}</span>
          </span>
        </div>

        <div class="rounded-2xl border border-trait bg-surface p-7 shadow-[0_12px_32px_-12px_rgb(10_26_51/0.18)] sm:p-9">
          <p v-if="notice && step === 'password'" class="mb-6 rounded-md bg-brume px-4 py-3 text-[0.9375rem]" role="status">
            {{ notice }}
          </p>

          <!-- Étape 1 -->
          <form v-if="step === 'password'" class="space-y-5" @submit.prevent="submitPassword">
            <div>
              <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">{{ tr('Connexion') }}</h1>
              <p class="mt-2 text-ardoise">{{ tr('Accédez à l’espace d’administration du site.') }}</p>
            </div>
            <div>
              <label for="admin-email" class="block font-medium">{{ tr('Adresse e-mail') }}</label>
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
              <label for="admin-password" class="block font-medium">{{ tr('Mot de passe') }}</label>
              <div class="relative mt-2">
                <input
                  id="admin-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  required
                  maxlength="128"
                  class="champ pr-12"
                />
                <button
                  type="button"
                  class="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-ardoise hover:text-nuit"
                  :aria-label="showPassword ? tr('Masquer le mot de passe') : tr('Afficher le mot de passe')"
                  :aria-pressed="showPassword"
                  aria-controls="admin-password"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" class="size-5" :stroke-width="1.75" aria-hidden="true" />
                  <Eye v-else class="size-5" :stroke-width="1.75" aria-hidden="true" />
                </button>
              </div>
            </div>
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || !email || !password">
              {{ pending ? tr('Vérification…') : tr('Continuer') }}
            </AppButton>
            <button type="button" class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4" @click="forgot">
              {{ tr('Mot de passe oublié ?') }}
            </button>
          </form>

          <!-- Mot de passe oublié : l'adresse e-mail -->
          <form v-else-if="step === 'forgot'" class="space-y-5" @submit.prevent="submitForgot">
            <div>
              <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">{{ tr('Mot de passe oublié') }}</h1>
              <p class="mt-2 text-ardoise">
                {{ tr('Saisissez l’adresse e-mail de votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe.') }}
              </p>
            </div>
            <div>
              <label for="admin-forgot-email" class="block font-medium">{{ tr('Adresse e-mail') }}</label>
              <input
                id="admin-forgot-email"
                v-model="email"
                type="email"
                autocomplete="username"
                required
                maxlength="254"
                class="champ mt-2"
                @input="error = ''"
              />
            </div>
            <TurnstileWidget ref="turnstile" v-model="turnstileToken" />
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || !email">
              {{ pending ? tr('Envoi…') : tr('Recevoir le lien') }}
            </AppButton>
            <button type="button" class="flex w-full items-center justify-center gap-2 text-[0.9375rem] font-medium underline underline-offset-4" @click="restart">
              <ArrowLeft class="size-4" :stroke-width="1.75" aria-hidden="true" />
              {{ tr('Retour à la connexion') }}
            </button>
          </form>

          <!-- Mot de passe oublié : demande envoyée -->
          <div v-else-if="step === 'forgot_sent'" class="space-y-5">
            <div role="status">
              <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">{{ tr('Vérifiez votre boîte e-mail') }}</h1>
              <p class="mt-2 text-ardoise">
                {{ tr('Si un compte existe pour {email}, un lien vient de partir. Il est valable 30 minutes et ne sert qu’une fois. Pensez à regarder dans les courriers indésirables.', { email: email.trim() }) }}
              </p>
            </div>
            <button type="button" class="flex w-full items-center justify-center gap-2 text-[0.9375rem] font-medium underline underline-offset-4" @click="restart">
              <ArrowLeft class="size-4" :stroke-width="1.75" aria-hidden="true" />
              {{ tr('Retour à la connexion') }}
            </button>
          </div>

          <!-- Étape 2 sans téléphone : code de secours -->
          <form v-else-if="step === 'recovery'" class="space-y-5" @submit.prevent="submitRecovery">
            <div>
              <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">{{ tr('Code de secours') }}</h1>
              <p class="mt-2 text-ardoise">
                {{ tr('Saisissez un des codes de secours que vous avez gardés. Chaque code ne sert qu’une fois.') }}
              </p>
            </div>
            <div>
              <label for="admin-recovery" class="block font-medium">{{ tr('Code de secours') }}</label>
              <input
                id="admin-recovery"
                v-model="recoveryCode"
                type="text"
                autocomplete="one-time-code"
                autocapitalize="characters"
                spellcheck="false"
                required
                maxlength="20"
                placeholder="XXXXX-XXXXX"
                class="champ mt-2 font-mono tracking-wider uppercase"
                :aria-invalid="!!error"
                @input="error = ''"
              />
            </div>
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || !recoveryReady">
              {{ pending ? tr('Vérification…') : tr('Se connecter') }}
            </AppButton>
            <button type="button" class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4" @click="useRecovery(false)">
              {{ tr('Utiliser le code de l’application') }}
            </button>
          </form>

          <!-- Étape 2 : code -->
          <form v-else class="space-y-5" @submit.prevent="submitCode">
            <h1 ref="heading" tabindex="-1" class="text-2xl outline-none">
              {{
                step === 'totp_setup'
                  ? tr('Activez la vérification en deux étapes')
                  : step === 'email_code'
                    ? tr('Code reçu par e-mail')
                    : tr('Code de vérification')
              }}
            </h1>

            <template v-if="step === 'totp_setup'">
              <ol class="list-decimal space-y-2 pl-5 text-[0.9375rem]">
                <li>{{ tr('Ouvrez votre application d’authentification (Google Authenticator, Microsoft Authenticator…).') }}</li>
                <li>{{ tr('Ajoutez un compte en scannant ce QR code.') }}</li>
                <li>{{ tr('Saisissez le code à 6 chiffres qu’elle affiche.') }}</li>
              </ol>
              <div v-if="setup" class="flex flex-col items-center gap-3 rounded-xl bg-brume p-5">
                <img :src="setup.qrCode" width="200" height="200" :alt="tr('QR code à scanner avec l’application')" class="rounded-md bg-white" />
                <p class="text-center text-sm text-ardoise">
                  {{ tr('Pas d’appareil photo ? Saisissez cette clé :') }}
                  <span class="mt-1 block font-mono text-[0.9375rem] tracking-wide break-all text-nuit select-all">{{ secretGroups }}</span>
                </p>
              </div>
            </template>
            <p v-else-if="step === 'email_code'" class="text-ardoise">
              {{ tr('Nous venons d’envoyer un code à 6 chiffres à votre adresse e-mail. Il est valable 10 minutes et ne sert qu’une fois.') }}
            </p>
            <p v-else class="text-ardoise">{{ tr('Saisissez le code à 6 chiffres affiché par votre application d’authentification.') }}</p>

            <AdminCodeInput
              ref="codeInput"
              v-model="code"
              :disabled="pending"
              :invalid="!!error"
              @input="error = ''"
              @complete="submitCode"
            />
            <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
            <p v-else-if="resendNotice" role="status" class="rounded-md bg-brume px-4 py-3 text-[0.9375rem]">{{ resendNotice }}</p>
            <AppButton type="submit" class="w-full" :disabled="pending || code.length !== 6">
              {{ pending ? tr('Vérification…') : tr('Se connecter') }}
            </AppButton>
            <button
              v-if="step === 'email_code'"
              type="button"
              class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4 disabled:no-underline disabled:opacity-60"
              :disabled="pending || resendIn > 0"
              @click="resendCode"
            >
              {{ resendIn > 0 ? tr('Renvoyer le code dans {n} s', { n: resendIn }) : tr('Renvoyer le code') }}
            </button>
            <button
              v-if="step === 'totp'"
              type="button"
              class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4"
              @click="useRecovery(true)"
            >
              {{ tr('Téléphone indisponible ? Utiliser un code de secours') }}
            </button>
            <button type="button" class="w-full text-center text-[0.9375rem] font-medium underline underline-offset-4" @click="restart">
              {{ tr('Recommencer avec le mot de passe') }}
            </button>
          </form>
        </div>

        <NuxtLink to="/" class="mt-6 flex items-center justify-center gap-2 text-[0.9375rem] font-medium text-ardoise hover:text-nuit">
          <ArrowLeft class="size-4" :stroke-width="1.75" aria-hidden="true" />
          {{ tr('Retour au site') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
