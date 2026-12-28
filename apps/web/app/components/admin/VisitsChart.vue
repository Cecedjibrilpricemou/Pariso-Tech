<script setup lang="ts">
/**
 * Visites par jour : une seule série, une barre par jour.
 * Survol ou flèches du clavier : date et nombre exact.
 * Lecteurs d'écran : tableau équivalent.
 */
const props = withDefaults(
  defineProps<{ days: { day: string; views: number }[]; /** Hauteur réduite (tableau de bord). */ compact?: boolean }>(),
  { compact: false },
);
// Compact : sur ordinateur, la hauteur suit l'écran (9 à 20 rem) pour remplir sans faire défiler.
const height = computed(() => (props.compact ? 'h-36 lg:h-[clamp(9rem,calc(100dvh-36rem),20rem)]' : 'h-44'));

const max = computed(() => Math.max(1, ...props.days.map((d) => d.views)));
// Graduation ronde au-dessus du maximum (1, 2, 5, 10, 20, 50…).
const top = computed(() => {
  const m = max.value;
  const step = 10 ** Math.floor(Math.log10(m));
  return [1, 2, 5, 10].map((k) => k * step).find((v) => v >= m) ?? m;
});

const dayFormat = new Intl.DateTimeFormat(boLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const shortFormat = new Intl.DateTimeFormat(boLocale(), { timeZone: 'UTC', day: 'numeric', month: 'short' });
const label = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));
const short = (day: string) => shortFormat.format(new Date(`${day}T00:00:00Z`));

const hovered = ref<number | null>(null);

/** Clavier : le graphique reçoit le focus, les flèches passent d'un jour à l'autre. */
function onKeydown(event: KeyboardEvent) {
  const last = props.days.length - 1;
  if (last < 0) return;
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -last, End: last };
  const step = moves[event.key];
  if (step === undefined) return;
  event.preventDefault();
  hovered.value = Math.min(last, Math.max(0, (hovered.value ?? last) + step));
}
const ticks = computed(() => {
  const n = props.days.length;
  if (n === 0) return [];
  return [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
});
</script>

<template>
  <figure>
    <div
      class="relative rounded-md focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-nuit"
      tabindex="0"
      :aria-label="tr('Visites par jour. Flèches gauche et droite pour lire chaque jour.')"
      @mouseleave="hovered = null"
      @focus="hovered = days.length ? days.length - 1 : null"
      @blur="hovered = null"
      @keydown="onKeydown"
    >
      <!-- Graduations (discrètes) -->
      <div class="pointer-events-none absolute inset-x-0 top-0" :class="height" aria-hidden="true">
        <div class="absolute inset-x-0 top-0 border-t border-dashed border-trait" />
        <span class="absolute -top-2.5 right-0 bg-surface pl-1 text-xs text-ardoise">{{ top }}</span>
        <div class="absolute inset-x-0 top-1/2 border-t border-dashed border-trait" />
        <span class="absolute top-1/2 right-0 -translate-y-1/2 bg-surface pl-1 text-xs text-ardoise">{{ top / 2 }}</span>
      </div>

      <div class="relative flex items-end gap-[2px] border-b border-ardoise-clair pr-8" :class="height" aria-hidden="true">
        <div
          v-for="(d, i) in days"
          :key="d.day"
          class="relative flex h-full flex-1 items-end"
          @mouseenter="hovered = i"
        >
          <div
            class="w-full rounded-t-[4px] transition-colors duration-100"
            :class="hovered === i ? 'bg-nuit' : 'bg-nuit/75'"
            :style="{ height: d.views ? `max(2px, ${(d.views / top) * 100}%)` : '0' }"
          />
          <div
            v-if="hovered === i"
            class="pointer-events-none absolute bottom-full z-10 mb-2 rounded-md bg-nuit px-2.5 py-1.5 text-sm whitespace-nowrap text-inverse shadow-lg"
            :class="i < 3 ? 'left-0' : i > days.length - 4 ? 'right-0' : 'left-1/2 -translate-x-1/2'"
          >
            <span class="first-letter:uppercase">{{ label(d.day) }}</span> :
            <strong class="font-semibold">{{ d.views }}</strong> {{ d.views > 1 ? tr('visites') : tr('visite') }}
          </div>
        </div>
      </div>

      <div class="relative mt-2 h-5 pr-8 text-xs text-ardoise" aria-hidden="true">
        <span
          v-for="i in ticks"
          :key="i"
          class="absolute"
          :class="i === 0 ? 'left-0' : i === days.length - 1 ? 'right-8' : '-translate-x-1/2'"
          :style="i !== 0 && i !== days.length - 1 ? { left: `${((i + 0.5) / days.length) * 100}%` } : undefined"
        >
          {{ short(days[i]!.day) }}
        </span>
      </div>
    </div>

    <!-- Conteneur masqué : une table seule ignore la hauteur de 1 px et allongerait la page. -->
    <div class="sr-only">
      <table>
        <caption>{{ tr('Visites par jour') }}</caption>
        <thead>
          <tr><th scope="col">{{ tr('Jour') }}</th><th scope="col">{{ tr('Visites') }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="d in days" :key="d.day">
            <td>{{ label(d.day) }}</td>
            <td>{{ d.views }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>
