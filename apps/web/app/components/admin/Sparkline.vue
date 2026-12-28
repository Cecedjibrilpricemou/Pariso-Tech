<script setup lang="ts">
/**
 * Petite courbe d'une tendance, sans axe : le chiffre exact est écrit à côté.
 * Elle part de zéro, pour ne pas grossir les petits écarts.
 * Une valeur null coupe la ligne (aucune donnée ce jour-là).
 */
const props = defineProps<{ values: (number | null)[] }>();

const W = 96;
const H = 40;
const PAD = 4;

const points = computed(() => {
  const known = props.values.filter((v): v is number => v !== null);
  if (known.length === 0) return [];
  const min = Math.min(0, ...known);
  const max = Math.max(...known);
  const span = max - min || 1;
  const n = props.values.length;
  return props.values.map((v, i) =>
    v === null
      ? null
      : {
          x: n === 1 ? W / 2 : PAD + (i / (n - 1)) * (W - PAD * 2),
          // Série plate : au milieu.
          y: max === min ? H / 2 : H - PAD - ((v - min) / span) * (H - PAD * 2),
        },
  );
});

/** Morceaux continus de la ligne, séparés par les valeurs absentes. */
const segments = computed(() => {
  const out: { x: number; y: number }[][] = [[]];
  for (const p of points.value) {
    if (p) out[out.length - 1]!.push(p);
    else if (out[out.length - 1]!.length) out.push([]);
  }
  return out.filter((s) => s.length);
});
const path = (s: { x: number; y: number }[]) => s.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
const area = (s: { x: number; y: number }[]) =>
  s.length > 1 ? `${path(s)} L${s.at(-1)!.x.toFixed(1)} ${H} L${s[0]!.x.toFixed(1)} ${H} Z` : '';
const last = computed(() => [...points.value].reverse().find((p) => p) ?? null);
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" class="h-10 w-24 shrink-0 overflow-visible" aria-hidden="true" focusable="false">
    <template v-for="(s, i) in segments" :key="i">
      <path v-if="area(s)" :d="area(s)" class="fill-nuit/10" />
      <path :d="path(s)" fill="none" class="stroke-nuit/70" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
    </template>
    <circle v-if="last" :cx="last.x" :cy="last.y" r="3" class="fill-nuit stroke-surface" stroke-width="2" />
  </svg>
</template>
