<script setup lang="ts">
/** Bloc « Écrivez-nous » : le message arrive par e-mail et dans le back office. */
const { t, locale } = useI18n();
const localePath = useLocalePath();
const { $api } = useNuxtApp();
const site = useSiteStore();

const SUBJECTS = ['QUESTION', 'PROJECT', 'PARTNERSHIP', 'OTHER'] as const;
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
  <div class="grid gap-10 lg:grid-cols-12 lg:gap-12">
    <div class="lg:col-span-5">
      <p class="max-w-md text-lg text-ardoise">{{ t('contact.lead') }}</p>
      <p class="mt-6">
        {{ t('contact.requestHint') }}
        <NuxtLink :to="localePath('demande')" class="font-semibold underline underline-offset-4">
          {{ t('contact.requestLink') }}
        </NuxtLink>
      </p>
      <div v-if="site.whatsappUrl || site.contact.email" class="mt-8 border-t border-trait pt-6">
        <p class="text-ardoise">{{ t('contact.direct') }}</p>
        <ul class="mt-3 space-y-2 font-medium">
          <li v-if="site.whatsappUrl">
            <a :href="site.whatsappUrl" target="_blank" rel="noopener" class="underline underline-offset-4">
              {{ t('footer.whatsapp') }}
            </a>
          </li>
          <li v-if="site.contact.email">
            <a :href="`mailto:${site.contact.email}`" class="break-all underline underline-offset-4">
              {{ site.contact.email }}
            </a>
          </li>
        </ul>
      </div>
    </div>

    <div class="rounded-2xl border border-trait bg-surface p-6 sm:p-8 lg:col-span-7">
      <div v-if="state === 'sent'">
        <p ref="confirmation" role="status" tabindex="-1" class="text-lg outline-none">{{ t('contact.sent') }}</p>
        <AppButton variant="contour" class="mt-6" @click="again">{{ t('contact.again') }}</AppButton>
      </div>

      <form v-else class="relative grid gap-5 sm:grid-cols-2" novalidate @submit.prevent="submit">
        <div>
          <label for="contact-nom" class="block font-medium">{{ t('contact.name') }}</label>
          <input
            id="contact-nom"
            v-model="form.fullName"
            required
            maxlength="120"
            autocomplete="name"
            class="mt-2 h-12 w-full rounded-md border border-trait px-4 focus:border-nuit"
          />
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
            class="mt-2 h-12 w-full rounded-md border border-trait px-4 focus:border-nuit"
          />
        </div>
        <div>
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
            class="mt-2 h-12 w-full rounded-md border border-trait px-4 focus:border-nuit"
            @blur="leavePhone"
          />
          <p v-if="showPhoneError" id="contact-telephone-erreur" class="mt-1 text-sm font-medium text-nuit">
            {{ t('contact.phoneInvalid') }}
          </p>
        </div>
        <div>
          <label for="contact-sujet" class="block font-medium">{{ t('contact.subject') }}</label>
          <select
            id="contact-sujet"
            v-model="form.subject"
            class="mt-2 h-12 w-full rounded-md border border-trait bg-surface px-3 focus:border-nuit"
          >
            <option v-for="s in SUBJECTS" :key="s" :value="s">{{ t(`contact.subjects.${s}`) }}</option>
          </select>
        </div>
        <div class="sm:col-span-2">
          <label for="contact-message" class="block font-medium">{{ t('contact.message') }}</label>
          <textarea
            id="contact-message"
            v-model="form.message"
            required
            minlength="10"
            maxlength="2000"
            rows="5"
            aria-describedby="contact-message-aide"
            class="mt-2 w-full rounded-md border border-trait px-4 py-3 focus:border-nuit"
          />
          <p id="contact-message-aide" class="mt-1 text-sm text-ardoise">{{ t('contact.messageHelp') }}</p>
        </div>

        <!-- Champ piège : invisible pour les visiteurs, rempli par les robots. -->
        <div class="absolute -left-[9999px]" aria-hidden="true">
          <label for="contact-site">Site web</label>
          <input id="contact-site" v-model="form.website" tabindex="-1" autocomplete="off" />
        </div>

        <div class="sm:col-span-2">
          <TurnstileWidget ref="turnstile" v-model="token" />
          <p v-if="error" role="alert" class="mt-3 text-[0.9375rem] font-medium text-nuit">{{ error }}</p>
          <p class="mt-3 text-sm text-ardoise">
            {{ t('contact.privacy') }}
            <NuxtLink :to="localePath('confidentialite')" class="font-medium text-nuit underline underline-offset-4">
              {{ t('legal.more') }}
            </NuxtLink>
          </p>
          <AppButton
            type="submit"
            class="mt-5 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="state === 'sending' || !ready"
          >
            {{ state === 'sending' ? t('contact.sending') : t('contact.submit') }}
          </AppButton>
        </div>
      </form>
    </div>
  </div>
</template>
