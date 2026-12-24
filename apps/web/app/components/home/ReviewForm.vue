<script setup lang="ts">
/** Dépôt d'un avis : publié seulement après validation dans le back office. */
const { t, locale } = useI18n();
const localePath = useLocalePath();
const { $api } = useNuxtApp();

const form = reactive({ authorName: '', rating: 0, comment: '', website: '' });
const token = ref('');
const turnstile = ref<{ reset: () => void; enabled: boolean } | null>(null);
const state = ref<'idle' | 'sending' | 'sent'>('idle');
const error = ref('');
const confirmation = ref<HTMLElement | null>(null);

const commentTooShort = computed(() => form.comment.trim().length < 10);

async function submit() {
  error.value = '';
  if (!form.rating) {
    error.value = t('reviews.form.ratingRequired');
    return;
  }
  if (turnstile.value?.enabled && !token.value) {
    error.value = t('form.turnstilePending');
    return;
  }
  state.value = 'sending';
  try {
    await $api('/public/reviews', {
      method: 'POST',
      body: { ...form, locale: locale.value },
      headers: token.value ? { 'X-Turnstile-Token': token.value } : undefined,
    });
    state.value = 'sent';
    // Le formulaire disparaît : on amène le visiteur sur le message.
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
</script>

<template>
  <div class="rounded-2xl bg-surface p-6 sm:p-8">
    <h3 class="text-xl">{{ t('reviews.form.title') }}</h3>

    <p v-if="state === 'sent'" ref="confirmation" role="status" tabindex="-1" class="mt-4 text-ardoise outline-none">
      {{ t('reviews.form.sent') }}
    </p>

    <form v-else class="relative mt-6 space-y-5" novalidate @submit.prevent="submit">
      <div>
        <label for="avis-nom" class="block font-medium">{{ t('reviews.form.name') }}</label>
        <input
          id="avis-nom"
          v-model="form.authorName"
          required
          maxlength="80"
          autocomplete="name"
          class="mt-2 h-12 w-full rounded-md border border-trait px-4 focus:border-nuit"
        />
      </div>

      <fieldset>
        <legend class="font-medium">{{ t('reviews.form.rating') }}</legend>
        <div class="mt-2 flex gap-1">
          <label v-for="i in 5" :key="i" class="cursor-pointer">
            <input v-model="form.rating" type="radio" name="note" :value="i" class="peer sr-only" />
            <span class="sr-only">{{ t('reviews.form.stars', { count: i }, i) }}</span>
            <svg
              viewBox="0 0 20 20"
              class="size-9 rounded peer-focus-visible:outline-3 peer-focus-visible:outline-nuit"
              :class="i <= form.rating ? 'text-action' : 'text-trait'"
              aria-hidden="true"
            >
              <path fill="currentColor" d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" />
            </svg>
          </label>
        </div>
      </fieldset>

      <div>
        <label for="avis-commentaire" class="block font-medium">{{ t('reviews.form.comment') }}</label>
        <textarea
          id="avis-commentaire"
          v-model="form.comment"
          required
          minlength="10"
          maxlength="1000"
          rows="4"
          aria-describedby="avis-commentaire-aide"
          class="mt-2 w-full rounded-md border border-trait px-4 py-3 focus:border-nuit"
        />
        <p id="avis-commentaire-aide" class="mt-1 text-sm text-ardoise">{{ t('reviews.form.commentHelp') }}</p>
      </div>

      <!-- Champ piège : invisible pour les visiteurs, rempli par les robots. -->
      <div class="absolute -left-[9999px]" aria-hidden="true">
        <label for="avis-site">Site web</label>
        <input id="avis-site" v-model="form.website" tabindex="-1" autocomplete="off" />
      </div>

      <TurnstileWidget ref="turnstile" v-model="token" />

      <p v-if="error" role="alert" class="text-[0.9375rem] font-medium text-nuit">
        {{ error }}
      </p>

      <p class="text-sm text-ardoise">
        {{ t('reviews.form.moderation') }}
        <NuxtLink :to="localePath('confidentialite')" class="font-medium text-nuit underline underline-offset-4">
          {{ t('legal.more') }}
        </NuxtLink>
      </p>

      <AppButton
        type="submit"
        :disabled="state === 'sending' || !form.authorName.trim() || commentTooShort"
        class="disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ state === 'sending' ? t('reviews.form.sending') : t('reviews.form.submit') }}
      </AppButton>
    </form>
  </div>
</template>
