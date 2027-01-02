<script setup lang="ts">
import { CircleCheck, FileText, Mail, MessageCircle, Send } from '@lucide/vue';

/**
 * Bloc « Écrivez-nous » : le message arrive par e-mail et dans le back office.
 * À gauche, un panneau bleu nuit avec les autres moyens de nous joindre ; à
 * droite, le formulaire (sujet en puces, compteur sous le message).
 */
const { t, locale } = useI18n();
const localePath = useLocalePath();
const { $api } = useNuxtApp();
const site = useSiteStore();

const SUBJECTS = ['QUESTION', 'PROJECT', 'PARTNERSHIP', 'OTHER'] as const;
const MAX = 2000;
const empty = () => ({ fullName: '', email: '', phone: '', subject: 'QUESTION', message: '', website: '' });

const form = reactive(empty());
const token = ref('');
const turnstile = ref<{ reset: () => void; enabled: boolean } | null>(null);
const state = ref<'idle' | 'sending' | 'sent'>('idle');
const error = ref('');
const confirmation = ref<HTMLElement | null>(null);

const phoneInvalid = computed(() => !!form.phone.trim() && !isPhone(form.phone));
// L'erreur du numéro s'affiche en quittant le champ, pas pendant la saisie.
const phoneLeft = ref(false);
const showPhoneError = computed(() => phoneLeft.value && phoneInvalid.value);
const count = computed(() => form.message.length);
const ready = computed(
  () => form.fullName.trim() && isEmail(form.email) && !phoneInvalid.value && form.message.trim().length >= 10,
);

async function submit() {
  error.value = '';
  if (turnstile.value?.enabled && !token.value) {
    error.value = t('form.turnstilePending');
    return;
  }
  state.value = 'sending';
  try {
    await $api('/public/messages', {
      method: 'POST',
      body: {
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() ? normalizePhone(form.phone) : undefined,
        message: form.message.trim(),
        locale: locale.value,
      },
      headers: token.value ? { 'X-Turnstile-Token': token.value } : undefined,
    });
    state.value = 'sent';
    await nextTick();
    confirmation.value?.focus();
  } catch (e) {
    state.value = 'idle';
    const status = (e as { statusCode?: number }).statusCode;
    error.value =
      status === 429 ? t('form.tooMany') : status === 400 || status === 403 ? t('form.invalid') : t('form.failed');
    turnstile.value?.reset();
  }
}

function leavePhone() {
  phoneLeft.value = true;
  if (isPhone(form.phone)) form.phone = normalizePhone(form.phone);
}

function again() {
  Object.assign(form, empty());
  token.value = '';
  phoneLeft.value = false;
  state.value = 'idle';
}
</script>

<template>
  <div class="grid overflow-hidden rounded-[var(--radius-bloc)] bg-surface shadow-[0_32px_64px_-40px_rgb(10_26_51/0.5)] ring-1 ring-trait lg:grid-cols-12">
    <!-- Panneau : les autres moyens de nous joindre -->
    <div class="panneau sur-fond-sombre relative flex flex-col bg-encre p-7 text-white sm:p-10 lg:col-span-5">
      <p class="max-w-md font-display text-xl font-semibold leading-snug text-white sm:text-2xl">{{ t('contact.lead') }}</p>

      <p v-if="site.whatsappUrl || site.contact.email" class="mt-8 text-sm text-white/60 lg:mt-auto lg:pt-8">{{ t('contact.direct') }}</p>
      <ul class="grid gap-3" :class="site.whatsappUrl || site.contact.email ? 'mt-3' : 'mt-8 lg:mt-auto'">
        <li v-if="site.whatsappUrl">
          <a :href="site.whatsappUrl" target="_blank" rel="noopener" class="ligne">
            <span class="pastille"><MessageCircle class="size-5" :stroke-width="1.75" aria-hidden="true" /></span>
            <span class="min-w-0">
              <span class="block font-semibold">{{ t('footer.whatsapp') }}</span>
              <span class="block text-sm text-white/65">{{ t('contact.whatsappHint') }}</span>
            </span>
          </a>
        </li>
        <li v-if="site.contact.email">
          <a :href="`mailto:${site.contact.email}`" class="ligne">
            <span class="pastille"><Mail class="size-5" :stroke-width="1.75" aria-hidden="true" /></span>
            <span class="min-w-0">
              <span class="block font-semibold">{{ t('contact.emailTitle') }}</span>
              <span class="block break-all text-sm text-white/65">{{ site.contact.email }}</span>
            </span>
          </a>
        </li>
        <li>
          <NuxtLink :to="localePath('demande')" class="ligne">
            <span class="pastille"><FileText class="size-5" :stroke-width="1.75" aria-hidden="true" /></span>
            <span class="min-w-0">
              <span class="block font-semibold">{{ t('contact.requestHint') }}</span>
              <span class="block text-sm text-action-vif underline underline-offset-4">{{ t('contact.requestLink') }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <!-- Formulaire -->
    <div class="p-6 sm:p-10 lg:col-span-7">
      <div v-if="state === 'sent'" class="flex h-full flex-col items-start justify-center py-6">
        <span class="flex size-14 items-center justify-center rounded-full bg-succes/15 text-succes">
          <CircleCheck class="size-8" :stroke-width="1.75" aria-hidden="true" />
        </span>
        <p ref="confirmation" role="status" tabindex="-1" class="mt-5 max-w-md text-lg outline-none">{{ t('contact.sent') }}</p>
        <AppButton variant="contour" class="mt-6" @click="again">{{ t('contact.again') }}</AppButton>
      </div>

      <form v-else class="relative grid gap-5 sm:grid-cols-2" novalidate @submit.prevent="submit">
        <div>
          <label for="contact-nom" class="block font-medium">{{ t('contact.name') }}</label>
          <input id="contact-nom" v-model="form.fullName" required maxlength="120" autocomplete="name" class="saisie mt-2 h-12" />
        </div>
        <div>
          <label for="contact-email" class="block font-medium">{{ t('contact.email') }}</label>
          <input
            id="contact-email"
            v-model="form.email"
            type="email"
            required
            maxlength="254"
            autocomplete="email"
            class="saisie mt-2 h-12"
          />
        </div>
        <div class="sm:col-span-2">
          <label for="contact-telephone" class="block font-medium">
            {{ t('contact.phone') }} <span class="font-normal text-ardoise">({{ t('contact.optional') }})</span>
          </label>
          <input
            id="contact-telephone"
            v-model="form.phone"
            type="tel"
            maxlength="30"
            inputmode="tel"
            autocomplete="tel"
            placeholder="+224 620 00 00 00"
            :aria-invalid="showPhoneError || undefined"
            :aria-describedby="showPhoneError ? 'contact-telephone-erreur' : undefined"
            class="saisie mt-2 h-12"
            @blur="leavePhone"
          />
          <p v-if="showPhoneError" id="contact-telephone-erreur" class="mt-1 text-sm font-medium text-erreur">
            {{ t('contact.phoneInvalid') }}
          </p>
        </div>
        <div class="sm:col-span-2">
          <span id="contact-sujet" class="block font-medium">{{ t('contact.subject') }}</span>
          <div role="radiogroup" aria-labelledby="contact-sujet" class="mt-2 flex flex-wrap gap-2">
            <label
              v-for="s in SUBJECTS"
              :key="s"
              class="cursor-pointer rounded-full px-4 py-2 font-medium ring-1 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-nuit motion-reduce:transition-none"
              :class="form.subject === s ? 'bg-encre text-white ring-encre dark:bg-action dark:text-encre dark:ring-action' : 'bg-brume text-nuit ring-trait hover:ring-ardoise'"
            >
              <input v-model="form.subject" type="radio" name="contact-sujet" :value="s" class="sr-only" />
              {{ t(`contact.subjects.${s}`) }}
            </label>
          </div>
        </div>
        <div class="sm:col-span-2">
          <label for="contact-message" class="block font-medium">{{ t('contact.message') }}</label>
          <textarea
            id="contact-message"
            v-model="form.message"
            required
            minlength="10"
            :maxlength="MAX"
            rows="5"
            aria-describedby="contact-message-aide"
            class="saisie mt-2 py-3"
          />
          <div class="mt-1 flex justify-between gap-4 text-sm text-ardoise">
            <p id="contact-message-aide">{{ t('contact.messageHelp') }}</p>
            <p aria-hidden="true" class="tabular-nums" :class="count >= MAX ? 'font-medium text-nuit' : ''">{{ count }} / {{ MAX }}</p>
          </div>
        </div>

        <!-- Champ piège : invisible pour les visiteurs, rempli par les robots. -->
        <div class="absolute -left-[9999px]" aria-hidden="true">
          <label for="contact-site">Site web</label>
          <input id="contact-site" v-model="form.website" tabindex="-1" autocomplete="off" />
        </div>

        <div class="sm:col-span-2">
          <TurnstileWidget ref="turnstile" v-model="token" />
          <p v-if="error" role="alert" class="mt-3 text-[0.9375rem] font-medium text-erreur">{{ error }}</p>
          <AppButton
            type="submit"
            class="mt-4 w-full justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="state === 'sending' || !ready"
          >
            <Send class="size-5" :stroke-width="1.75" aria-hidden="true" />
            {{ state === 'sending' ? t('contact.sending') : t('contact.submit') }}
          </AppButton>
          <p class="mt-3 text-center text-sm text-ardoise">
            {{ t('contact.privacy') }}
            <NuxtLink :to="localePath('confidentialite')" class="font-medium text-nuit underline underline-offset-4">
              {{ t('legal.more') }}
            </NuxtLink>
          </p>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
/* Halo orange discret en bas du panneau. */
.panneau {
  background-image: radial-gradient(70% 45% at 0% 100%, rgb(242 140 40 / 0.2), transparent 70%);
}

.ligne {
  display: flex;
  align-items: center;
  gap: 1rem;
  border-radius: 1rem;
  padding: 0.875rem 1rem;
  background-color: rgb(255 255 255 / 0.06);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.08);
  transition: background-color 0.2s;
}
.ligne:hover {
  background-color: rgb(255 255 255 / 0.11);
}
.pastille {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.75rem;
  background-color: rgb(242 140 40 / 0.16);
  color: var(--color-action-vif);
}

/* Champs : fond léger, coins arrondis, bord orange au focus. */
.saisie {
  display: block;
  width: 100%;
  border: 1px solid transparent;
  border-radius: 0.75rem;
  background-color: var(--color-brume);
  padding-inline: 1rem;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.saisie:hover {
  border-color: var(--color-trait);
}
.saisie:focus {
  border-color: var(--color-action);
  background-color: var(--color-surface);
  outline: none;
  box-shadow: 0 0 0 3px rgb(242 140 40 / 0.2);
}
.saisie[aria-invalid='true'] {
  border-color: var(--color-erreur);
}
@media (prefers-reduced-motion: reduce) {
  .ligne,
  .saisie {
    transition: none;
  }
}
</style>
