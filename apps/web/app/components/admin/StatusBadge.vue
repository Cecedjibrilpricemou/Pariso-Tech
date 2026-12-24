<script setup lang="ts">
import type { RequestStatus } from '#shared/types/admin';

/** Statut d'une demande : toujours écrit en toutes lettres. */
const props = defineProps<{ status: RequestStatus }>();

const STYLES: Record<RequestStatus, string> = {
  NEW: 'bg-action/20 text-nuit',
  IN_PROGRESS: 'bg-brume text-nuit',
  QUOTE_SENT: 'bg-brume text-nuit',
  WON: 'bg-nuit text-inverse',
  LOST: 'border border-trait text-ardoise',
};
</script>

<template>
  <span
    class="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium whitespace-nowrap"
    :class="STYLES[props.status]"
  >
    <span v-if="status === 'NEW'" class="size-1.5 rounded-full bg-action" aria-hidden="true" />
    {{ STATUS_LABELS[status] }}
  </span>
</template>
