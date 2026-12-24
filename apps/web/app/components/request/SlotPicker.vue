<script setup lang="ts">
import type { DemoSlot } from '#shared/types/site';

/**
 * Réservation d'un créneau de démo : un jour, puis une heure.
 * Chaîne vide = pas de créneau, l'équipe propose une date.
 * Les heures sont celles de Conakry (GMT), pour tout le monde.
 */
const model = defineModel<string>({ required: true });
const props = defineProps<{
  slots: DemoSlot[];
  status: 'loading' | 'ready' | 'error';
}>();
const emit = defineEmits<{ retry: [] }>();
const { t, locale } = useI18n();

const TIME_ZONE = 'Africa/Conakry';
const dayKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dayLabel = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      timeZone: TIME_ZONE,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }),
);
const timeLabel = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
    }),
);

const days = computed(() => {
  const groups = new Map<string, DemoSlot[]>();
  for (const slot of props.slots) {
    const key = dayKey.format(new Date(slot.startsAt));
    groups.set(key, [...(groups.get(key) ?? []), slot]);
  }
  return [...groups].map(([key, slots]) => ({
    key,
    label: dayLabel.value.format(new Date(slots[0]!.startsAt)),
    slots,
  }));
});

const selectedDay = ref('');
// Jour du créneau retenu, sinon le premier jour disponible.
watchEffect(() => {
  const chosen = props.slots.find((s) => s.id === model.value);
  if (chosen) selectedDay.value = dayKey.format(new Date(chosen.startsAt));
  else if (!days.value.some((d) => d.key === selectedDay.value))
    selectedDay.value = days.value[0]?.key ?? '';
});
const daySlots = computed(
  () => days.value.find((d) => d.key === selectedDay.value)?.slots ?? [],
);

const chipClass = (active: boolean) => [
  'relative flex cursor-pointer items-center justify-center rounded-md border px-3 font-medium transition-colors duration-150',
  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-nuit',
  active
    ? 'border-nuit bg-nuit text-inverse'
    : 'border-trait bg-surface hover:border-nuit',
];
</script>

<template>
  <div class="rounded-xl bg-brume p-5 sm:p-6">
    <h3 class="text-lg">{{ t('request.slots.title') }}</h3>
    <p class="mt-1 text-sm text-ardoise">{{ t('request.slots.timezone') }}</p>

    <p v-if="status === 'loading'" class="mt-5 text-ardoise" role="status">
      {{ t('request.slots.loading') }}
    </p>

    <div v-else-if="status === 'error'" class="mt-5">
      <p class="text-ardoise">{{ t('request.slots.loadError') }}</p>
      <button
        type="button"
        class="mt-2 font-medium underline underline-offset-4"
        @click="emit('retry')"
      >
        {{ t('request.slots.retry') }}
      </button>
    </div>

    <template v-else-if="days.length">
      <fieldset class="mt-5 min-w-0">
        <legend class="text-sm font-medium">
          {{ t('request.slots.day') }}
        </legend>
        <div class="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-2">
          <label
            v-for="day in days"
            :key="day.key"
            :class="chipClass(selectedDay === day.key)"
            class="h-12 shrink-0"
          >
            <input
              v-model="selectedDay"
              type="radio"
              name="jour"
              :value="day.key"
              class="sr-only"
            />
            <span class="first-letter:uppercase">{{ day.label }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="mt-4">
        <legend class="text-sm font-medium">
          {{ t('request.slots.time') }}
        </legend>
        <div class="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
          <label
            v-for="slot in daySlots"
            :key="slot.id"
            :class="chipClass(model === slot.id)"
            class="h-11"
          >
            <input
              v-model="model"
              type="radio"
              name="creneau"
              :value="slot.id"
              class="sr-only"
            />
            <time :datetime="slot.startsAt">{{
              timeLabel.format(new Date(slot.startsAt))
            }}</time>
          </label>
        </div>
      </fieldset>

      <label class="mt-5 flex cursor-pointer items-start gap-3">
        <input
          v-model="model"
          type="radio"
          name="creneau"
          value=""
          class="mt-1 size-4 accent-nuit"
        />
        <span>{{ t('request.slots.none') }}</span>
      </label>
    </template>

    <p v-else class="mt-5 text-ardoise">{{ t('request.slots.empty') }}</p>
  </div>
</template>
