<script setup lang="ts">
import type { AdminSlot } from '#shared/types/admin';
import { BellRing, CalendarClock, Trash2 } from '@lucide/vue';

definePageMeta({ layout: 'admin' });
useHead({ title: () => tr('Créneaux de démo') });

const api = useAdminApi();
const toast = useToast();
const base = useAdminBase();

const DURATIONS = [15, 30, 45, 60, 90];
const RANGES = [14, 30, 60];

// Conakry est à l'heure UTC toute l'année : la date du jour en UTC suffit.
const today = new Date().toISOString().slice(0, 10);
const form = reactive({ date: today, from: '09:00', to: '12:00', durationMinutes: 45 });
const adding = ref(false);

const range = ref(30);
const slots = ref<AdminSlot[]>([]);
const loaded = ref(false);

async function load() {
  try {
    slots.value = await api<AdminSlot[]>('/admin/demo-slots', { query: { days: range.value } });
  } catch (e) {
    toast.error(apiErrorMessage(e, tr('Les créneaux n’ont pas pu être chargés.')));
  } finally {
    loaded.value = true;
  }
}
onMounted(load);
watch(range, load);

const preview = computed(() => {
  const [fh, fm] = form.from.split(':').map(Number);
  const [th, tm] = form.to.split(':').map(Number);
  const minutes = (th! * 60 + tm!) - (fh! * 60 + fm!);
  return minutes > 0 ? Math.floor(minutes / form.durationMinutes) : 0;
});

async function add() {
  adding.value = true;
  try {
    const { created, skipped } = await api<{ created: number; skipped: number }>('/admin/demo-slots/day', {
      method: 'POST',
      body: { ...form },
    });
    toast.success(trn(created, '{n} créneau ajouté', '{n} créneaux ajoutés') +
      (skipped ? trn(skipped, ' ({n} existait déjà).', ' ({n} existaient déjà).') : '.'));
    // Formulaire prêt pour le jour suivant, horaires par défaut.
    const next = new Date(`${form.date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    Object.assign(form, { date: next.toISOString().slice(0, 10), from: '09:00', to: '12:00', durationMinutes: 45 });
    await load();
  } catch (e) {
    toast.error(apiErrorMessage(e));
  } finally {
    adding.value = false;
  }
}

async function remove(slot: AdminSlot) {
  try {
    await api(`/admin/demo-slots/${slot.id}`, { method: 'DELETE' });
    slots.value = slots.value.filter((s) => s.id !== slot.id);
    toast.success(tr('Créneau du {date} supprimé.', { date: formatDateTime(slot.startsAt) }));
  } catch (e) {
    toast.error(apiErrorMessage(e));
  }
}

const days = computed(() => {
  const groups = new Map<string, AdminSlot[]>();
  for (const slot of slots.value) {
    const key = slot.startsAt.slice(0, 10);
    groups.set(key, [...(groups.get(key) ?? []), slot]);
  }
  return [...groups].map(([key, list]) => ({
    key,
    label: formatDay(list[0]!.startsAt),
    slots: list,
    booked: list.filter((s) => s.appointment).length,
  }));
});

const isPast = (slot: AdminSlot) => new Date(slot.endsAt).getTime() < Date.now();
</script>

<template>
  <div>
    <AdminPageHeader
      :title="tr('Créneaux de démo')"
      :description="tr('Les créneaux libres sont proposés sur le site, de 2 heures à 60 jours à l’avance. Heures de Conakry (GMT).')"
    />

    <section class="mb-8 rounded-2xl bg-surface p-6" aria-labelledby="titre-ajout">
      <h2 id="titre-ajout" class="text-xl">{{ tr('Ajouter des créneaux') }}</h2>
      <p class="mt-1 text-[0.9375rem] text-ardoise">{{ tr('La plage horaire est découpée en créneaux de la durée choisie.') }}</p>
      <form class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end" @submit.prevent="add">
        <div>
          <label for="creneau-date" class="block font-medium">{{ tr('Jour') }}</label>
          <input id="creneau-date" v-model="form.date" type="date" :min="today" required class="champ mt-2" />
        </div>
        <div>
          <label for="creneau-debut" class="block font-medium">{{ tr('De') }}</label>
          <input id="creneau-debut" v-model="form.from" type="time" step="900" required class="champ mt-2" />
        </div>
        <div>
          <label for="creneau-fin" class="block font-medium">{{ tr('À') }}</label>
          <input id="creneau-fin" v-model="form.to" type="time" step="900" required class="champ mt-2" />
        </div>
        <div>
          <label for="creneau-duree" class="block font-medium">{{ tr('Durée d’une démo') }}</label>
          <select id="creneau-duree" v-model="form.durationMinutes" class="champ mt-2">
            <option v-for="d in DURATIONS" :key="d" :value="d">{{ tr('{n} minutes', { n: d }) }}</option>
          </select>
        </div>
        <AppButton type="submit" :disabled="adding || preview === 0" class="disabled:opacity-40">
          {{ adding ? tr('Ajout…') : preview > 1 ? `Ajouter ${preview} créneaux` : tr('Ajouter le créneau') }}
        </AppButton>
      </form>
      <p v-if="preview === 0" class="mt-3 text-sm text-ardoise">{{ tr('La plage est plus courte qu’une démo : allongez-la.') }}</p>
    </section>

    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-2xl">{{ tr('Planning') }}</h2>
      <div class="flex items-center gap-3">
        <label for="periode-creneaux" class="text-[0.9375rem] text-ardoise">{{ tr('Afficher') }}</label>
        <select id="periode-creneaux" v-model="range" class="champ w-auto">
          <option v-for="r in RANGES" :key="r" :value="r">{{ tr('{n} prochains jours', { n: r }) }}</option>
        </select>
      </div>
    </div>

    <div v-if="days.length" class="space-y-4">
      <section v-for="day in days" :key="day.key" class="rounded-2xl bg-surface p-5" :aria-labelledby="`jour-${day.key}`">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 :id="`jour-${day.key}`" class="text-lg first-letter:uppercase">{{ day.label }}</h3>
          <p class="text-sm text-ardoise">
            {{ trn(day.slots.length, '{n} créneau', '{n} créneaux') }}, {{ trn(day.booked, '{n} réservé', '{n} réservés') }}
          </p>
        </div>
        <ul class="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="slot in day.slots"
            :key="slot.id"
            class="flex min-h-14 items-center justify-between gap-3 rounded-lg border px-4 py-2"
            :class="slot.appointment ? 'border-nuit bg-nuit text-inverse' : 'border-trait'"
          >
            <span class="min-w-0">
              <span class="block font-medium tabular-nums">{{ tr('{from} à {to}', { from: formatTime(slot.startsAt), to: formatTime(slot.endsAt) }) }}</span>
              <NuxtLink
                v-if="slot.appointment"
                :to="`${base}/demandes/${slot.appointment.request.id}`"
                class="block truncate text-sm text-ardoise-clair underline underline-offset-4 hover:text-white"
              >
                {{ slot.appointment.request.fullName }}<template v-if="slot.appointment.status === 'DONE'">{{ tr(', démo faite') }}</template>
              </NuxtLink>
              <span
                v-if="slot.appointment?.reminderSentAt && slot.appointment.status === 'BOOKED'"
                class="mt-0.5 flex items-center gap-1 text-sm text-ardoise-clair"
              >
                <BellRing class="size-3.5" :stroke-width="1.75" aria-hidden="true" />
                {{ tr('Rappel envoyé') }}
              </span>
              <span v-else class="block text-sm text-ardoise">{{ isPast(slot) ? tr('Passé, non réservé') : tr('Libre') }}</span>
            </span>
            <button
              v-if="!slot.appointment"
              type="button"
              class="grid size-10 shrink-0 place-items-center rounded-md text-ardoise hover:bg-brume hover:text-nuit"
              @click="remove(slot)"
            >
              <Trash2 class="size-5" aria-hidden="true" />
              <span class="sr-only">{{ tr('Supprimer le créneau de {time}', { time: formatTime(slot.startsAt) }) }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
    <AdminEmptyState
      v-else-if="loaded"
      :icon="CalendarClock"
      :title="tr('Aucun créneau sur cette période.')"
      :text="tr('Ajoutez des créneaux ci-dessus. Sans créneau, le formulaire propose au visiteur d’être recontacté pour fixer une date.')"
      class="rounded-2xl bg-surface"
    />
  </div>
</template>
