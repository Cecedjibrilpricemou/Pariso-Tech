<script setup lang="ts">
import type { AdminReply } from '#shared/types/admin';
import { Send } from '@lucide/vue';

/**
 * Échanges par e-mail d'un message ou d'une demande. La réponse part par
 * e-mail avec un lien valable 30 jours : l'internaute répond depuis ce lien.
 */
const props = defineProps<{
  replies: AdminReply[];
  /** Adresse d'envoi, ex. /admin/messages/<id>/replies. */
  endpoint: string;
  email: string | null;
  name: string;
  /** Fin de validité du dernier lien envoyé. */
  expiresAt: string | null;
}>();
const emit = defineEmits<{ sent: [] }>();

const api = useAdminApi();
const toast = useToast();

const content = ref('');
const sending = ref(false);
const linkActive = computed(() => !!props.expiresAt && new Date(props.expiresAt).getTime() > Date.now());

async function send() {
  if (!content.value.trim() || !props.email) return;
  sending.value = true;
  try {
    await api(props.endpoint, { method: 'POST', body: { content: content.value.trim() } });
    content.value = '';
    toast.success(tr('Réponse envoyée à {email}.', { email: props.email }));
    emit('sent');
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-echanges">
    <h2 id="titre-echanges" class="text-xl">{{ tr('Échanges par e-mail') }}</h2>

    <ol v-if="replies.length" class="mt-5 space-y-4">
      <li
        v-for="r in replies"
        :key="r.id"
        class="rounded-xl p-4"
        :class="r.author === 'TEAM' ? 'bg-brume sm:ml-10' : 'border border-trait sm:mr-10'"
      >
        <p class="flex flex-wrap items-baseline gap-x-2 text-sm text-ardoise">
          <span class="font-semibold text-nuit">
            {{ r.author === 'TEAM' ? (r.admin?.email ?? tr('Compte supprimé')) : name }}
          </span>
          <time :datetime="r.createdAt">{{ formatDateTime(r.createdAt) }}</time>
        </p>
        <p class="mt-2 whitespace-pre-line break-words">{{ r.content }}</p>
      </li>
    </ol>
    <p v-else class="mt-2 text-[0.9375rem] text-ardoise">{{ tr('Aucun échange pour le moment.') }}</p>

    <p v-if="!email" class="mt-5 rounded-md bg-brume px-4 py-3 text-[0.9375rem]">
      {{ tr('Pas d’adresse e-mail : répondez par WhatsApp ou par téléphone.') }}
    </p>
    <form v-else class="mt-5 space-y-3" @submit.prevent="send">
      <label for="reponse-email" class="block font-medium">{{ tr('Votre réponse') }}</label>
      <textarea id="reponse-email" v-model="content" rows="5" maxlength="5000" class="champ" />
      <p class="text-sm text-ardoise">
        {{ tr('Envoyée par e-mail à {email}, avec un lien pour vous répondre valable 30 jours.', { email }) }}
        <template v-if="linkActive">{{ tr('Le lien actuel, valable jusqu’au {date}, ne marchera plus.', { date: formatDateTime(expiresAt!) }) }}</template>
      </p>
      <AppButton type="submit" :disabled="sending || !content.trim()" class="gap-2 disabled:opacity-40">
        <Send class="size-5" aria-hidden="true" />
        {{ sending ? tr('Envoi…') : tr('Envoyer par e-mail') }}
      </AppButton>
    </form>
  </section>
</template>
