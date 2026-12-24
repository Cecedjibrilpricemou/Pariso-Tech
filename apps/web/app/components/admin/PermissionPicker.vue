<script setup lang="ts">
import { Check } from '@lucide/vue';

/**
 * Choix des rubriques d'un administrateur : cases à cocher par groupe,
 * et choix rapides (Commercial, Rédaction, Tout).
 */
const props = defineProps<{ id: string }>();
const model = defineModel<string[]>({ required: true });

function toggle(key: Permission, on: boolean) {
  model.value = on ? [...new Set([...model.value, key])] : model.value.filter((p) => p !== key);
}
function applyPreset(permissions: Permission[]) {
  model.value = [...permissions];
}
const isPreset = (permissions: Permission[]) =>
  permissions.length === model.value.length && permissions.every((p) => model.value.includes(p));
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-2" role="group" :aria-label="tr('Choix rapide')">
      <span class="mr-1 text-[0.9375rem] text-ardoise">{{ tr('Choix rapide') }}</span>
      <button
        v-for="preset in PERMISSION_PRESETS"
        :key="preset.label"
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[0.9375rem] font-medium transition-colors"
        :class="isPreset(preset.permissions) ? 'border-nuit bg-nuit text-inverse' : 'border-trait hover:border-nuit'"
        :aria-pressed="isPreset(preset.permissions)"
        @click="applyPreset(preset.permissions)"
      >
        <Check v-if="isPreset(preset.permissions)" class="size-4" aria-hidden="true" />
        {{ tr(preset.label) }}
      </button>
    </div>

    <div class="mt-5 grid gap-5 md:grid-cols-3">
      <fieldset v-for="group in PERMISSION_GROUPS" :key="group.label" class="min-w-0">
        <legend class="mb-2 text-sm font-semibold text-ardoise">{{ tr(group.label) }}</legend>
        <ul class="space-y-2">
          <li v-for="item in group.items" :key="item.key">
            <label
              :for="`${props.id}-${item.key}`"
              class="flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors"
              :class="model.includes(item.key) ? 'border-nuit bg-brume' : 'border-trait hover:border-ardoise'"
            >
              <input
                :id="`${props.id}-${item.key}`"
                type="checkbox"
                class="mt-0.5 size-5 shrink-0 accent-nuit"
                :checked="model.includes(item.key)"
                @change="toggle(item.key, ($event.target as HTMLInputElement).checked)"
              />
              <span class="min-w-0">
                <span class="block font-medium">{{ tr(item.label) }}</span>
                <span class="block text-sm text-ardoise">{{ tr(item.hint) }}</span>
              </span>
            </label>
          </li>
        </ul>
      </fieldset>
    </div>
    <p class="mt-4 text-sm text-ardoise">
      {{ tr('Le tableau de bord et « Mon profil » sont toujours ouverts. La page Administrateurs et le journal restent à vous seul.') }}
    </p>
  </div>
</template>
