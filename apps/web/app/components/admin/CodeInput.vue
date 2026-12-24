<script setup lang="ts">
/**
 * Saisie d'un code à usage unique, case par case (6 chiffres par défaut).
 *
 *  - passage automatique à la case suivante, retour arrière, flèches ;
 *  - collage du code entier et remplissage automatique du téléphone
 *    (autocomplete="one-time-code" sur la première case) ;
 *  - émet « complete » dès que toutes les cases sont remplies.
 *
 *   <AdminCodeInput ref="saisie" v-model="code" :invalid="!!error" @complete="submit" />
 *   saisie.value?.clear()  -> efface et replace le curseur dans la 1re case
 */
const props = withDefaults(
  defineProps<{ length?: number; label?: string; disabled?: boolean; invalid?: boolean }>(),
  { length: 6, label: tr('Code à 6 chiffres'), disabled: false, invalid: false },
);
const emit = defineEmits<{ complete: [code: string]; input: [] }>();
const model = defineModel<string>({ default: '' });

const digits = ref<string[]>(Array(props.length).fill(''));
const boxes = ref<HTMLInputElement[]>([]);

// Le parent remet le code à vide (changement d'étape) : on vide les cases.
watch(model, (value) => {
  if (value === '' && digits.value.some((d) => d !== '')) digits.value = Array(props.length).fill('');
});

function focusBox(index: number) {
  const box = boxes.value[index];
  box?.focus();
  box?.select();
}

function commit() {
  model.value = digits.value.join('');
  if (digits.value.every((d) => d !== '')) emit('complete', model.value);
}

function fillFrom(index: number, value: string) {
  const next = [...digits.value];
  for (let i = 0; i < value.length && index + i < props.length; i++) next[index + i] = value[i]!;
  digits.value = next;
  focusBox(Math.min(index + value.length, props.length - 1));
  commit();
}

function onInput(index: number, event: Event) {
  const box = event.target as HTMLInputElement;
  const value = box.value.replace(/\D/g, '');
  emit('input');
  if (value.length > 1) {
    fillFrom(index, value);
    return;
  }
  digits.value[index] = value;
  box.value = value;
  if (value && index < props.length - 1) focusBox(index + 1);
  commit();
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    event.preventDefault();
    digits.value[index - 1] = '';
    commit();
    focusBox(index - 1);
  } else if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault();
    focusBox(index - 1);
  } else if (event.key === 'ArrowRight' && index < props.length - 1) {
    event.preventDefault();
    focusBox(index + 1);
  }
}

function onPaste(index: number, event: ClipboardEvent) {
  const text = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '');
  if (!text) return;
  event.preventDefault();
  emit('input');
  fillFrom(index, text);
}

function clear() {
  digits.value = Array(props.length).fill('');
  model.value = '';
  nextTick(() => focusBox(0));
}

defineExpose({ clear, focus: () => focusBox(0) });
</script>

<template>
  <fieldset :disabled="disabled" class="min-w-0">
    <legend class="block font-medium">{{ label }}</legend>
    <div class="mt-2 grid max-w-[26rem] gap-2 sm:gap-3" :style="{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }">
      <input
        v-for="(digit, i) in digits"
        :key="i"
        :ref="(el) => { if (el) boxes[i] = el as HTMLInputElement; }"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        :maxlength="length"
        :autocomplete="i === 0 ? 'one-time-code' : 'off'"
        :value="digit"
        :aria-label="tr('Chiffre {n} sur {total}', { n: i + 1, total: length })"
        :aria-invalid="invalid ? 'true' : undefined"
        class="case-code"
        :class="{ 'case-code--remplie': digit !== '', 'case-code--erreur': invalid }"
        @input="onInput(i, $event)"
        @keydown="onKeydown(i, $event)"
        @paste="onPaste(i, $event)"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </div>
  </fieldset>
</template>

<style scoped>
.case-code {
  width: 100%;
  min-width: 0;
  height: 3.5rem;
  border: 1.5px solid var(--color-trait);
  border-radius: 0.875rem;
  background-color: var(--color-surface);
  color: var(--color-nuit);
  caret-color: var(--color-action);
  text-align: center;
  font-family: var(--font-display);
  font-size: 1.625rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.case-code:focus {
  outline: none;
  border-color: var(--color-nuit);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-action) 45%, transparent);
}
.case-code--remplie {
  border-color: var(--color-nuit);
}
.case-code--erreur {
  border-color: var(--color-erreur);
  animation: secousse 0.35s;
}
fieldset:disabled .case-code {
  opacity: 0.6;
}
@media (min-width: 40rem) {
  .case-code {
    height: 4rem;
  }
}
@keyframes secousse {
  25% {
    transform: translateX(-4px);
  }
  75% {
    transform: translateX(4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .case-code--erreur {
    animation: none;
  }
}
</style>
