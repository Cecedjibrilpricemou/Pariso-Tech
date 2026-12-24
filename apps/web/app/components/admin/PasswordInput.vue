<script setup lang="ts">
import { Eye, EyeOff } from '@lucide/vue';

/** Champ de mot de passe avec un œil pour afficher ou masquer la saisie. */
const props = withDefaults(
  defineProps<{ id: string; autocomplete?: string; minlength?: number; describedby?: string }>(),
  { autocomplete: 'current-password', minlength: undefined, describedby: undefined },
);
const model = defineModel<string>({ required: true });
const visible = ref(false);
</script>

<template>
  <div class="relative">
    <input
      :id="props.id"
      v-model="model"
      :type="visible ? 'text' : 'password'"
      :autocomplete="props.autocomplete"
      :minlength="props.minlength"
      :aria-describedby="props.describedby"
      maxlength="128"
      required
      class="champ pr-12"
    />
    <button
      type="button"
      class="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-ardoise hover:text-nuit"
      :aria-label="visible ? tr('Masquer le mot de passe') : tr('Afficher le mot de passe')"
      :aria-pressed="visible"
      :aria-controls="props.id"
      @click="visible = !visible"
    >
      <EyeOff v-if="visible" class="size-5" :stroke-width="1.75" aria-hidden="true" />
      <Eye v-else class="size-5" :stroke-width="1.75" aria-hidden="true" />
    </button>
  </div>
</template>
