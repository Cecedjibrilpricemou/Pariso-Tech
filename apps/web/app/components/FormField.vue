<script setup lang="ts">
/**
 * Libellé, aide et message d'erreur d'un champ.
 * Le champ lui-même vient du slot, qui reçoit les attributs d'accessibilité :
 * <FormField v-slot="field" ...><input v-bind="field" /></FormField>
 */
const props = defineProps<{
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
}>();
const { t } = useI18n();

const describedBy = computed(
  () =>
    [props.error && `${props.id}-erreur`, props.hint && `${props.id}-aide`]
      .filter(Boolean)
      .join(' ') || undefined,
);
// Objet plutôt que props séparées : Vue renommerait « aria-describedby ».
const controlAttrs = computed(() => ({
  id: props.id,
  'aria-invalid': props.error ? ('true' as const) : undefined,
  'aria-describedby': describedBy.value,
}));
</script>

<template>
  <div>
    <label :for="id" class="block font-medium">
      {{ label }}
      <span v-if="optional" class="font-normal text-ardoise"
        >({{ t('request.optional') }})</span
      >
    </label>
    <p v-if="hint" :id="`${id}-aide`" class="mt-1 text-sm text-ardoise">
      {{ hint }}
    </p>
    <div class="mt-2">
      <slot v-bind="controlAttrs" />
    </div>
    <p
      v-if="error"
      :id="`${id}-erreur`"
      class="mt-2 text-[0.9375rem] font-medium text-erreur"
    >
      {{ error }}
    </p>
  </div>
</template>
