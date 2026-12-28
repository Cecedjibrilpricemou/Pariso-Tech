<script setup lang="ts">
import type { AdminMessageDetail, MessageStatus } from '#shared/types/admin';
import { Archive, ArchiveRestore, ChevronLeft, Trash2 } from '@lucide/vue';

definePageMeta({ layout: 'admin' });

const api = useAdminApi();
const toast = useToast();
const confirm = useConfirm();
const base = useAdminBase();
const route = useRoute();
const router = useRouter();
const admin = useAdminStore();

const id = computed(() => String(route.params.id));
const message = ref<AdminMessageDetail | null>(null);
const error = ref('');
const notFound = ref(false);

useHead({ title: () => (message.value ? tr('Message de {name}', { name: message.value.fullName }) : tr('Message')) });

async function load() {
  try {
    message.value = await api<AdminMessageDetail>(`/admin/messages/${id.value}`);
    // Ouvrir un message nouveau le marque comme lu : la pastille du menu suit.
    admin.refreshCounts();
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 400) notFound.value = true;
    else error.value = apiErrorMessage(e, tr('Le message n’a pas pu être chargé.'));
  }
}
onMounted(load);

async function changeStatus(status: MessageStatus) {
  if (!message.value) return;
  const previous = message.value.status;
  message.value.status = status;
  try {
    await api(`/admin/messages/${id.value}/status`, { method: 'PATCH', body: { status } });
    toast.success(tr('Statut enregistré : {status}.', { status: MESSAGE_STATUS_LABELS[status] }));
    admin.refreshCounts();
  } catch (e) {
    message.value.status = previous;
    toast.error(apiErrorMessage(e));
  }
}

async function remove() {
  if (!message.value) return;
  const ok = await confirm({
    title: tr('Supprimer ce message ?'),
    message: tr('Le message et ses échanges seront effacés pour de bon. Pour le ranger, archivez-le plutôt.'),
    confirmLabel: tr('Supprimer définitivement'),
    danger: true,
  });
  if (!ok) return;
  try {
    await api(`/admin/messages/${id.value}`, { method: 'DELETE' });
    toast.success(tr('Message supprimé.'));
    admin.refreshCounts();
    router.push(`${base.value}/messages`);
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}
</script>

<template>
  <div>
    <NuxtLink :to="`${base}/messages`" class="mb-4 inline-flex items-center gap-1 text-[0.9375rem] font-medium text-ardoise hover:text-nuit">
      <ChevronLeft class="size-4" aria-hidden="true" /> {{ tr('Messages') }}
    </NuxtLink>

    <div v-if="notFound" class="rounded-2xl bg-surface p-8">
      <h1 class="text-2xl">{{ tr('Message introuvable') }}</h1>
      <p class="mt-2 text-ardoise">{{ tr('Il a peut-être été supprimé, ou l’adresse est incomplète.') }}</p>
    </div>
    <p v-else-if="error" role="alert" class="rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>
    <p v-else-if="!message" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <template v-else>
      <AdminPageHeader :title="message.fullName">
        <template #before>
          <p class="mb-2 text-[0.9375rem] text-ardoise">
            {{ MESSAGE_SUBJECT_LABELS[message.subject] }}{{ tr(', reçu le') }}
            <time :datetime="message.createdAt">{{ formatDateTime(message.createdAt) }}</time>
          </p>
        </template>
        <template #actions>
          <AdminMessageBadge :status="message.status" />
        </template>
      </AdminPageHeader>

      <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div class="space-y-6">
          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-message">
            <h2 id="titre-message" class="text-xl">{{ tr('Message') }}</h2>
            <p class="mt-3 max-w-[70ch] whitespace-pre-line break-words">{{ message.message }}</p>
          </section>

          <AdminConversation
            :replies="message.replies"
            :endpoint="`/admin/messages/${message.id}/replies`"
            :email="message.email"
            :name="message.fullName"
            :expires-at="message.replyTokenExpiresAt"
            @sent="load"
          />
        </div>

        <div class="space-y-6">
          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-suivi">
            <h2 id="titre-suivi" class="text-xl">{{ tr('Suivi') }}</h2>
            <label for="statut" class="mt-4 block font-medium">{{ tr('Statut') }}</label>
            <select
              id="statut"
              class="champ mt-2"
              :value="message.status"
              @change="changeStatus(($event.target as HTMLSelectElement).value as MessageStatus)"
            >
              <option v-for="s in MESSAGE_STATUSES" :key="s" :value="s">{{ MESSAGE_STATUS_LABELS[s] }}</option>
            </select>
            <div class="mt-4 flex flex-wrap gap-3">
              <AppButton
                v-if="message.status !== 'ARCHIVED'"
                variant="contour"
                class="gap-2"
                @click="changeStatus('ARCHIVED')"
              >
                <Archive class="size-5" aria-hidden="true" /> {{ tr('Archiver') }}
              </AppButton>
              <AppButton v-else variant="contour" class="gap-2" @click="changeStatus('READ')">
                <ArchiveRestore class="size-5" aria-hidden="true" /> {{ tr('Sortir des archives') }}
              </AppButton>
              <button
                v-if="admin.isOwner"
                type="button"
                class="inline-flex items-center gap-1 font-medium text-erreur underline underline-offset-4"
                @click="remove"
              >
                <Trash2 class="size-4" aria-hidden="true" /> {{ tr('Supprimer') }}
              </button>
            </div>
          </section>

          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-contact">
            <h2 id="titre-contact" class="text-xl">{{ tr('Coordonnées') }}</h2>
            <dl class="mt-4 space-y-3">
              <div>
                <dt class="text-sm text-ardoise">{{ tr('E-mail') }}</dt>
                <dd class="font-medium break-all"><a :href="`mailto:${message.email}`" class="hover:underline">{{ message.email }}</a></dd>
              </div>
              <div v-if="message.phone">
                <dt class="text-sm text-ardoise">{{ tr('Téléphone') }}</dt>
                <dd class="font-medium"><a :href="`tel:${message.phone}`" class="hover:underline">{{ message.phone }}</a></dd>
              </div>
              <div>
                <dt class="text-sm text-ardoise">{{ tr('Langue du site') }}</dt>
                <dd class="font-medium">{{ message.locale === 'en' ? tr('Anglais') : tr('Français') }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
