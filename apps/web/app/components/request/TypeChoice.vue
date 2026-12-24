<script setup lang="ts">
import type { RequestType } from '#shared/types/site';
import {
  CalendarCheck,
  FileText,
  Handshake,
  LifeBuoy,
  UserRound,
} from '@lucide/vue';

/** Choix du type de demande : cinq cartes-boutons radio. */
const model = defineModel<RequestType | null>({ required: true });
defineProps<{ error?: string }>();
const { t } = useI18n();

const ICONS = {
  DEMO: CalendarCheck,
  QUOTE: FileText,
  PARTNERSHIP: Handshake,
  SUPPORT: LifeBuoy,
  APPLICATION: UserRound,
} as const;
</script>

<template>
  <fieldset :aria-describedby="error ? 'type-erreur' : undefined">
    <legend class="font-display text-2xl font-bold">
      {{ t('request.typeLegend') }}
    </legend>
    <div class="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label
        v-for="type in REQUEST_TYPES"
        :key="type"
        class="group relative flex cursor-pointer gap-4 rounded-xl border p-4 transition-colors duration-150 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-nuit"
        :class="
          model === type
            ? 'border-nuit bg-nuit text-inverse'
            : 'border-trait bg-surface hover:border-nuit'
        "
      >
        <input
          v-model="model"
          type="radio"
          name="type"
          :value="type"
          class="sr-only"
        />
        <span
          class="grid size-11 shrink-0 place-items-center rounded-lg"
          :class="model === type ? 'bg-action text-encre' : 'bg-brume text-nuit'"
        >
          <component
            :is="ICONS[type]"
            class="size-5"
            :stroke-width="1.75"
            aria-hidden="true"
          />
        </span>
        <span>
          <span class="block font-semibold">{{
            t(`request.types.${type}.label`)
          }}</span>
          <span
            class="mt-0.5 block text-sm"
            :class="model === type ? 'text-ardoise-clair' : 'text-ardoise'"
          >
            {{ t(`request.types.${type}.hint`) }}
          </span>
        </span>
      </label>
    </div>
    <p
      v-if="error"
      id="type-erreur"
      class="mt-3 text-[0.9375rem] font-medium text-erreur"
    >
      {{ error }}
    </p>
  </fieldset>
</template>
