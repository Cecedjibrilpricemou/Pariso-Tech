<script setup lang="ts">
import type { IconName } from '~/utils/icons';
/** Choix d'une icône parmi celles que le site sait afficher (ou aucune). */
const props = defineProps<{ id: string; label: string }>();
const model = defineModel<string>({ required: true });

const choices = computed(() => [
  { key: '', label: tr('Aucune'), icon: null },
  ...(Object.keys(ICONS) as IconName[]).map((key) => ({ key, label: ICON_LABELS[key], icon: ICONS[key] })),
]);
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="font-medium">{{ props.label }}</legend>
    <p class="mt-1 text-sm text-ardoise">{{ tr('Affichée à côté du titre.') }}</p>
    <div class="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
      <label
        v-for="choice in choices"
        :key="choice.key"
        class="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-center text-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-nuit"
        :class="model === choice.key ? 'border-nuit bg-nuit text-inverse' : 'border-trait bg-surface hover:border-ardoise'"
      >
        <input v-model="model" type="radio" :name="id" :value="choice.key" class="sr-only" />
        <component :is="choice.icon" v-if="choice.icon" class="size-6" :stroke-width="1.75" aria-hidden="true" />
        <span v-else class="grid size-6 place-items-center text-lg leading-none" aria-hidden="true">–</span>
        {{ choice.label }}
      </label>
    </div>
  </fieldset>
</template>
