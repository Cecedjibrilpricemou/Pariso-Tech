<script setup lang="ts">
import { LogOut, TriangleAlert } from '@lucide/vue';

/** Fenêtre de confirmation ouverte par useConfirm(). Échap ou « Annuler » : refus. */
const pending = useConfirmState();
const dialog = ref<HTMLDialogElement | null>(null);
const confirmButton = ref<HTMLButtonElement | null>(null);

watch(pending, async (value) => {
  await nextTick();
  if (value && !dialog.value?.open) {
    dialog.value?.showModal();
    // Le bouton sûr reçoit le focus quand l'action est risquée.
    if (!value.danger) confirmButton.value?.focus();
  } else if (!value && dialog.value?.open) dialog.value.close();
});

function answer(ok: boolean) {
  const current = pending.value;
  pending.value = null;
  current?.resolve(ok);
}

/** Clic sur le fond assombri : comme « Annuler ». */
function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) answer(false);
}
</script>

<template>
  <dialog
    ref="dialog"
    class="confirmation m-auto w-[calc(100%-2.5rem)] max-w-md rounded-2xl bg-surface p-0 text-nuit shadow-[0_24px_60px_-20px_rgb(6_17_31/0.5)] backdrop:bg-encre-profond/60 backdrop:backdrop-blur-[2px]"
    aria-labelledby="confirmation-titre"
    :aria-describedby="pending?.message ? 'confirmation-texte' : undefined"
    @cancel.prevent="answer(false)"
    @click="onBackdrop"
  >
    <div v-if="pending" class="p-6 sm:p-7">
      <span
        class="grid size-12 place-items-center rounded-full"
        :class="pending.danger ? 'bg-erreur/10 text-erreur' : 'bg-brume text-nuit'"
        aria-hidden="true"
      >
        <LogOut v-if="pending.danger" class="size-6" :stroke-width="1.75" />
        <TriangleAlert v-else class="size-6" :stroke-width="1.75" />
      </span>
      <h2 id="confirmation-titre" class="mt-4 text-xl">{{ pending.title }}</h2>
      <p v-if="pending.message" id="confirmation-texte" class="mt-2 text-ardoise">{{ pending.message }}</p>
      <div class="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AppButton variant="contour" @click="answer(false)">{{ pending.cancelLabel ?? tr('Annuler') }}</AppButton>
        <button
          ref="confirmButton"
          type="button"
          class="inline-flex h-11 items-center justify-center rounded-md px-5 text-[0.9375rem] font-semibold whitespace-nowrap text-inverse transition-colors duration-150"
          :class="pending.danger ? 'bg-erreur hover:opacity-90' : 'bg-nuit hover:bg-nuit-profond'"
          @click="answer(true)"
        >
          {{ pending.confirmLabel ?? tr('Confirmer') }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirmation[open] {
  animation: apparition 0.18s ease-out;
}
@keyframes apparition {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  .confirmation[open] {
    animation: none;
  }
}
</style>
