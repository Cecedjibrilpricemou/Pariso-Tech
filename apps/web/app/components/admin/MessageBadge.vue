<script setup lang="ts">
import type { MessageStatus } from '#shared/types/admin';

/** Statut d'un message « Écrivez-nous » : toujours écrit en toutes lettres. */
const props = defineProps<{ status: MessageStatus }>();

const STYLES: Record<MessageStatus, string> = {
  NEW: 'bg-action/20 text-nuit',
  READ: 'bg-brume text-nuit',
  ANSWERED: 'bg-nuit text-inverse',
  ARCHIVED: 'border border-trait text-ardoise',
};
</script>

<template>
  <span
    class="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium whitespace-nowrap"
    :class="STYLES[props.status]"
  >
    <span v-if="status === 'NEW'" class="size-1.5 rounded-full bg-action" aria-hidden="true" />
    {{ MESSAGE_STATUS_LABELS[status] }}
  </span>
</template>
