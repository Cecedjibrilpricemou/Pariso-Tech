<script setup lang="ts">
import { CircleAlert } from '@lucide/vue';

/**
 * Lien de l'e-mail de réponse : l'internaute lit l'échange et répond.
 * Le lien vaut 30 jours ; chaque nouvelle réponse de l'équipe en crée un
 * autre et l'ancien ne marche plus.
 */
interface PublicConversation {
  kind: 'message' | 'request';
  topic: string;
  fullName: string;
  createdAt: string;
  expiresAt: string;
  original: string | null;
  replies: { author: 'TEAM' | 'VISITOR'; content: string; createdAt: string }[];
}

const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useFormatDate();
const route = useRoute();
const { $api } = useNuxtApp();

usePageSeo({ title: () => t('conversation.title'), description: () => t('conversation.lead'), noindex: true });
// Le jeton est dans l'adresse : il ne doit pas partir vers d'autres sites.
useHead({ meta: [{ name: 'referrer', content: 'no-referrer' }] });

const token = computed(() => String(route.params.jeton ?? ''));

// Appel depuis le navigateur : la limite d'envois de l'API compte par visiteur.
const { data, status, refresh } = useApi<PublicConversation>(() => `/public/conversations/${token.value}`, {
  server: false,
  key: 'conversation',
});

const thread = computed(() => {
  const c = data.value;
  if (!c) return [];
  const first = c.original ? [{ author: 'VISITOR' as const, content: c.original, createdAt: c.createdAt }] : [];
  return [...first, ...c.replies];
});

/** Sujet du message ou type de la demande, dans la langue de la page. */
const topic = computed(() => {
  const c = data.value;
  if (!c) return '';
  return c.kind === 'message' ? t(`contact.subjects.${c.topic}`) : t(`request.types.${c.topic}.label`);
});

const content = ref('');
const website = ref('');
const turnstileToken = ref('');
const turnstile = ref<{ reset: () => void; enabled: boolean } | null>(null);
const sending = ref(false);
const sent = ref(false);
const error = ref('');

async function reply() {
  error.value = '';
  if (turnstile.value?.enabled && !turnstileToken.value) {
    error.value = t('form.turnstilePending');
    return;
  }
  sending.value = true;
  try {
    await $api(`/public/conversations/${token.value}/replies`, {
      method: 'POST',
      body: { content: content.value.trim(), website: website.value },
      headers: turnstileToken.value ? { 'X-Turnstile-Token': turnstileToken.value } : undefined,
    });
    content.value = '';
    sent.value = true;
    await refresh();
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    error.value =
      code === 429 ? t('form.tooMany') : code === 400 || code === 403 ? t('form.invalid') : t('form.failed');
    if (code === 404) await refresh();
  } finally {
    sending.value = false;
    turnstile.value?.reset();
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
    <p v-if="!data && (status === 'pending' || status === 'idle')" role="status" class="text-ardoise">
      {{ t('conversation.loading') }}
    </p>

    <div v-else-if="!data" class="rounded-2xl bg-surface p-7 sm:p-9">
      <CircleAlert class="size-8 text-erreur" :stroke-width="1.75" aria-hidden="true" />
      <h1 class="mt-4 text-2xl">{{ t('conversation.invalidTitle') }}</h1>
      <p class="mt-2 text-ardoise">{{ t('conversation.invalidText') }}</p>
      <AppButton :to="`${localePath('index')}#contact`" class="mt-6">{{ t('conversation.backHome') }}</AppButton>
    </div>

    <template v-else>
      <h1 class="text-3xl sm:text-4xl">{{ t('conversation.title') }}</h1>
      <p class="mt-3 text-lg text-ardoise">{{ topic }}</p>

      <ol class="mt-10 space-y-5">
        <li
          v-for="(item, i) in thread"
          :key="i"
          class="rounded-2xl p-5 sm:p-6"
          :class="item.author === 'TEAM' ? 'bg-brume sm:mr-12' : 'border border-trait sm:ml-12'"
        >
          <p class="flex flex-wrap items-baseline gap-x-3 text-sm">
            <span class="font-semibold">{{ item.author === 'TEAM' ? t('conversation.team') : t('conversation.you') }}</span>
            <time :datetime="item.createdAt" class="text-ardoise">{{ formatDate(item.createdAt) }}</time>
          </p>
          <p class="mt-2 whitespace-pre-line break-words">{{ item.content }}</p>
        </li>
      </ol>

      <form class="relative mt-10" novalidate @submit.prevent="reply">
        <label for="conversation-reponse" class="block font-medium">{{ t('conversation.reply') }}</label>
        <textarea
          id="conversation-reponse"
          v-model="content"
          required
          maxlength="2000"
          rows="5"
          aria-describedby="conversation-reponse-aide"
          class="mt-2 w-full rounded-md border border-trait bg-surface px-4 py-3 focus:border-nuit"
          @input="sent = false"
        />
        <p id="conversation-reponse-aide" class="mt-1 text-sm text-ardoise">
          {{ t('conversation.replyHelp') }} {{ t('conversation.expires', { date: formatDate(data.expiresAt) }) }}
        </p>

        <!-- Champ piège : invisible pour les visiteurs, rempli par les robots. -->
        <div class="absolute -left-[9999px]" aria-hidden="true">
          <label for="conversation-site">Site web</label>
          <input id="conversation-site" v-model="website" tabindex="-1" autocomplete="off" />
        </div>

        <div class="mt-4">
          <TurnstileWidget ref="turnstile" v-model="turnstileToken" />
        </div>
        <p v-if="error" role="alert" class="mt-3 text-[0.9375rem] font-medium text-nuit">{{ error }}</p>
        <p v-if="sent" role="status" class="mt-3 font-medium">{{ t('conversation.sent') }}</p>

        <AppButton
          type="submit"
          class="mt-5 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="sending || !content.trim()"
        >
          {{ sending ? t('conversation.sending') : t('conversation.submit') }}
        </AppButton>
      </form>
    </template>
  </div>
</template>
