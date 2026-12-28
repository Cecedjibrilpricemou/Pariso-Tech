<script setup lang="ts">
import type { AdminRequestDetail, AdminRequestNote, RequestStatus } from '#shared/types/admin';
import { ChevronLeft, Download, Mail, MessageCircle, Trash2 } from '@lucide/vue';

definePageMeta({ layout: 'admin' });

const api = useAdminApi();
const toast = useToast();
const base = useAdminBase();
const route = useRoute();
const admin = useAdminStore();
const { t } = useI18n();

const id = computed(() => String(route.params.id));
const request = ref<AdminRequestDetail | null>(null);
const error = ref('');
const notFound = ref(false);

useHead({ title: () => (request.value ? tr('Demande de {name}', { name: request.value.fullName }) : tr('Demande')) });

async function load() {
  try {
    request.value = await api<AdminRequestDetail>(`/admin/requests/${id.value}`);
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode === 404 || (e as { statusCode?: number }).statusCode === 400) {
      notFound.value = true;
    } else {
      error.value = apiErrorMessage(e, tr('La demande n’a pas pu être chargée.'));
    }
  }
}
onMounted(load);

// ─── Statut ───
async function changeStatus(status: RequestStatus) {
  if (!request.value) return;
  const previous = request.value.status;
  request.value.status = status;
  try {
    await api(`/admin/requests/${id.value}/status`, { method: 'PATCH', body: { status } });
    toast.success(tr('Statut enregistré : {status}.', { status: STATUS_LABELS[status] }));
    admin.refreshCounts();
  } catch (e) {
    request.value.status = previous;
    toast.error(apiErrorMessage(e));
  }
}

// ─── Répondre ───
const greeting = computed(() => {
  const r = request.value;
  if (!r) return '';
  const fr = r.locale !== 'en';
  return fr
    ? `Bonjour ${r.fullName}, ici Pariso Tech, au sujet de votre demande ${r.reference}.`
    : `Hello ${r.fullName}, this is Pariso Tech, about your request ${r.reference}.`;
});
const whatsappLink = computed(() =>
  request.value?.contact.whatsapp ? `${request.value.contact.whatsapp}?text=${encodeURIComponent(greeting.value)}` : null,
);
const emailLink = computed(() => {
  const r = request.value;
  if (!r?.contact.email) return null;
  const subject = r.locale === 'en' ? `Your request ${r.reference} – Pariso Tech` : `Votre demande ${r.reference} – Pariso Tech`;
  return `${r.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${greeting.value}\n\n`)}`;
});
const replies = computed(() => {
  const list = [
    whatsappLink.value && { channel: 'WHATSAPP', href: whatsappLink.value, label: tr('Répondre sur WhatsApp'), icon: MessageCircle },
    emailLink.value && { channel: 'EMAIL', href: emailLink.value, label: tr('Répondre par e-mail'), icon: Mail },
  ].filter(Boolean) as { channel: string; href: string; label: string; icon: typeof Mail }[];
  // Le canal choisi par le visiteur en premier.
  return list.sort((a) => (a.channel === request.value?.channel ? -1 : 1));
});

// ─── Réponses guidées ───
const answers = computed(() =>
  Object.entries(request.value?.answers ?? {})
    .filter(([, value]) => value)
    .map(([key, value]) => {
      const choices = (ANSWER_CHOICES as Record<string, readonly string[]>)[key];
      const label = choices?.includes(value) ? t(`request.choices.${key}.${value}`, {}, { locale: 'fr' }) : value;
      return { key, label: ANSWER_LABELS[key] ?? key, value: label, isLink: /^https?:\/\//.test(value) };
    }),
);

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} Ko` : `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;

// ─── Démo réservée ───
const confirmCancel = ref(false);
async function updateAppointment(status: 'DONE' | 'CANCELLED') {
  try {
    await api(`/admin/requests/${id.value}/appointment`, { method: 'PATCH', body: { status } });
    confirmCancel.value = false;
    toast.success(status === 'DONE' ? tr('Démo marquée comme faite.') : tr('Démo annulée : le créneau est de nouveau libre sur le site.'));
    await load();
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

// ─── Notes internes ───
const note = ref('');
const savingNote = ref(false);
const deleting = ref<string | null>(null);

async function addNote() {
  if (!note.value.trim() || !request.value) return;
  savingNote.value = true;
  try {
    const saved = await api<AdminRequestNote>(`/admin/requests/${id.value}/notes`, {
      method: 'POST',
      body: { content: note.value },
    });
    request.value.notes.push(saved);
    note.value = '';
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    savingNote.value = false;
  }
}

async function deleteNote(noteId: string) {
  if (!request.value) return;
  try {
    await api(`/admin/requests/${id.value}/notes/${noteId}`, { method: 'DELETE' });
    request.value.notes = request.value.notes.filter((n) => n.id !== noteId);
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    deleting.value = null;
  }
}

const subject = computed(() => {
  const r = request.value;
  if (!r) return null;
  if (r.jobOffer) return { label: tr('Poste visé'), value: r.jobOffer.title?.fr ?? '' };
  if (r.type === 'APPLICATION') return { label: tr('Poste visé'), value: tr('Candidature spontanée') };
  if (r.product) return { label: r.type === 'SUPPORT' ? tr('Application concernée') : tr('Plateforme'), value: r.product.name };
  if (r.service) return { label: tr('Service'), value: r.service.title?.fr ?? '' };
  return null;
});
</script>

<template>
  <div>
    <NuxtLink :to="`${base}/demandes`" class="mb-4 inline-flex items-center gap-1 text-[0.9375rem] font-medium text-ardoise hover:text-nuit">
      <ChevronLeft class="size-4" aria-hidden="true" /> {{ tr('Demandes') }}
    </NuxtLink>

    <div v-if="notFound" class="rounded-2xl bg-surface p-8">
      <h1 class="text-2xl">{{ tr('Demande introuvable') }}</h1>
      <p class="mt-2 text-ardoise">{{ tr('Elle a peut-être été supprimée, ou l’adresse est incomplète.') }}</p>
    </div>
    <p v-else-if="error" role="alert" class="rounded-md bg-surface px-4 py-3 font-medium text-erreur">{{ error }}</p>
    <p v-else-if="!request" class="text-ardoise" role="status">{{ tr('Chargement…') }}</p>

    <template v-else>
      <AdminPageHeader :title="request.fullName" :description="request.companyName ?? undefined">
        <template #before>
          <p class="mb-2 text-[0.9375rem] text-ardoise">
            {{ TYPE_LABELS[request.type] }}{{ tr(', reçue le') }}
            <time :datetime="request.createdAt">{{ formatDateTime(request.createdAt) }}</time>
          </p>
        </template>
        <template #actions>
          <span class="rounded-md bg-surface px-3 py-2 text-[0.9375rem]">
            {{ tr('Référence') }} <strong class="font-display tracking-wide">{{ request.reference }}</strong>
          </span>
        </template>
      </AdminPageHeader>

      <!--
        Sur téléphone et tablette, le suivi (statut, boutons pour répondre)
        vient en premier ; sur grand écran, il est en haut de la colonne de droite.
      -->
      <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <section class="rounded-2xl bg-surface p-6 xl:col-start-2 xl:row-start-1" aria-labelledby="titre-suivi">
          <h2 id="titre-suivi" class="text-xl">{{ tr('Suivi') }}</h2>
          <label for="statut" class="mt-4 block font-medium">{{ tr('Statut') }}</label>
          <select
            id="statut"
            class="champ mt-2"
            :value="request.status"
            @change="changeStatus(($event.target as HTMLSelectElement).value as RequestStatus)"
          >
            <option v-for="s in REQUEST_STATUSES" :key="s" :value="s">{{ STATUS_LABELS[s] }}</option>
          </select>

          <div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <AppButton
              v-for="(reply, i) in replies"
              :key="reply.channel"
              :href="reply.href"
              :variant="i === 0 ? 'action' : 'contour'"
              class="w-full gap-2"
              target="_blank"
              rel="noopener"
            >
              <component :is="reply.icon" class="size-5" aria-hidden="true" />
              {{ reply.label }}
            </AppButton>
          </div>
          <p class="mt-3 text-sm text-ardoise">
            {{ tr('Le visiteur a demandé une réponse {channel}', { channel: CHANNEL_PHRASES[request.channel] }) }}<template v-if="request.locale === 'en'">{{ tr(', en anglais') }}</template>.
          </p>
        </section>

        <!-- Colonne principale -->
        <div class="space-y-6 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-besoin">
            <h2 id="titre-besoin" class="text-xl">{{ tr('Besoin') }}</h2>
            <dl class="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <div v-if="subject">
                <dt class="text-sm text-ardoise">{{ subject.label }}</dt>
                <dd class="font-medium">{{ subject.value }}</dd>
              </div>
              <div v-for="a in answers" :key="a.key">
                <dt class="text-sm text-ardoise">{{ a.label }}</dt>
                <dd class="font-medium break-words">
                  <a v-if="a.isLink" :href="a.value" target="_blank" rel="noopener noreferrer" class="underline underline-offset-4">
                    {{ a.value }}
                  </a>
                  <template v-else>{{ a.value }}</template>
                </dd>
              </div>
            </dl>
            <div v-if="request.message" class="mt-6">
              <h3 class="text-sm font-normal text-ardoise">{{ tr('Message') }}</h3>
              <p class="mt-1 max-w-[70ch] whitespace-pre-line">{{ request.message }}</p>
            </div>
            <p v-else-if="!subject && !answers.length" class="mt-3 text-ardoise">{{ tr('Pas de précision ni de message.') }}</p>

            <a
              v-if="request.attachment"
              :href="`/api/admin/requests/${request.id}/attachment`"
              class="mt-6 inline-flex items-center gap-3 rounded-md border border-trait px-4 py-3 hover:border-nuit"
            >
              <Download class="size-5" aria-hidden="true" />
              <span>
                <span class="block font-medium">{{ tr('Télécharger le CV') }}</span>
                <span class="block text-sm text-ardoise">{{ request.attachment.originalName }}, {{ fileSize(request.attachment.sizeBytes) }}</span>
              </span>
            </a>
          </section>

          <AdminConversation
            :replies="request.replies"
            :endpoint="`/admin/requests/${request.id}/replies`"
            :email="request.email"
            :name="request.fullName"
            :expires-at="request.replyTokenExpiresAt"
            @sent="load"
          />

          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-notes">
            <h2 id="titre-notes" class="text-xl">{{ tr('Notes internes') }}</h2>
            <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('Visibles seulement dans le back office.') }}</p>
            <ol v-if="request.notes.length" class="mt-5 space-y-4">
              <li v-for="n in request.notes" :key="n.id" class="rounded-xl bg-brume p-4">
                <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm text-ardoise">
                  <span>{{ n.admin?.email ?? tr('Compte supprimé') }}, <time :datetime="n.createdAt">{{ formatDateTime(n.createdAt) }}</time></span>
                  <span v-if="deleting === n.id" class="flex gap-3">
                    <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="deleteNote(n.id)">
                      {{ tr('Confirmer la suppression') }}
                    </button>
                    <button type="button" class="font-medium underline underline-offset-4" @click="deleting = null">{{ tr('Garder') }}</button>
                  </span>
                  <button v-else type="button" class="inline-flex items-center gap-1 hover:text-nuit" @click="deleting = n.id">
                    <Trash2 class="size-4" aria-hidden="true" /> {{ tr('Supprimer') }}
                  </button>
                </div>
                <p class="mt-2 whitespace-pre-line">{{ n.content }}</p>
              </li>
            </ol>
            <form class="mt-5 space-y-3" @submit.prevent="addNote">
              <label for="nouvelle-note" class="block font-medium">{{ tr('Ajouter une note') }}</label>
              <textarea
                id="nouvelle-note"
                v-model="note"
                rows="3"
                maxlength="5000"
                class="champ"
                :placeholder="tr('Appel passé, devis envoyé, prochaine étape…')"
              />
              <AppButton type="submit" variant="contour" :disabled="savingNote || !note.trim()" class="disabled:opacity-40">
                {{ savingNote ? tr('Enregistrement…') : tr('Ajouter la note') }}
              </AppButton>
            </form>
          </section>
        </div>

        <!-- Colonne de droite, sous le suivi -->
        <div class="space-y-6 xl:col-start-2 xl:row-start-2">

          <section v-if="request.appointment" class="rounded-2xl bg-surface p-6" aria-labelledby="titre-demo">
            <h2 id="titre-demo" class="text-xl">{{ tr('Démo réservée') }}</h2>
            <p class="mt-3 text-lg font-medium first-letter:uppercase">{{ formatDay(request.appointment.slot.startsAt) }}</p>
            <p class="text-ardoise">
              {{ tr('{start} à {end}, heure de Conakry', { start: formatTime(request.appointment.slot.startsAt), end: formatTime(request.appointment.slot.endsAt) }) }}
            </p>
            <p v-if="request.appointment.status === 'DONE'" class="mt-4 font-medium">{{ tr('Démo faite.') }}</p>
            <div v-else class="mt-5 flex flex-wrap gap-3">
              <AppButton variant="contour" @click="updateAppointment('DONE')">{{ tr('Marquer comme faite') }}</AppButton>
              <template v-if="confirmCancel">
                <button type="button" class="font-medium text-erreur underline underline-offset-4" @click="updateAppointment('CANCELLED')">
                  {{ tr('Confirmer l’annulation') }}
                </button>
                <button type="button" class="font-medium underline underline-offset-4" @click="confirmCancel = false">{{ tr('Garder la démo') }}</button>
              </template>
              <button v-else type="button" class="font-medium underline underline-offset-4" @click="confirmCancel = true">
                {{ tr('Annuler la démo') }}
              </button>
            </div>
            <p v-if="confirmCancel" class="mt-3 text-sm text-ardoise">{{ tr('Le créneau redeviendra libre sur le site. Prévenez le visiteur.') }}</p>
          </section>

          <section class="rounded-2xl bg-surface p-6" aria-labelledby="titre-contact">
            <h2 id="titre-contact" class="text-xl">{{ tr('Coordonnées') }}</h2>
            <dl class="mt-4 space-y-3">
              <div v-if="request.phone">
                <dt class="text-sm text-ardoise">WhatsApp</dt>
                <dd class="font-medium"><a :href="`tel:${request.phone}`" class="hover:underline">{{ request.phone }}</a></dd>
              </div>
              <div v-if="request.email">
                <dt class="text-sm text-ardoise">{{ tr('E-mail') }}</dt>
                <dd class="font-medium break-all"><a :href="`mailto:${request.email}`" class="hover:underline">{{ request.email }}</a></dd>
              </div>
              <div>
                <dt class="text-sm text-ardoise">{{ tr('Langue du site') }}</dt>
                <dd class="font-medium">{{ request.locale === 'en' ? tr('Anglais') : tr('Français') }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
