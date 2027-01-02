<script setup lang="ts">
import { ChevronLeft, ChevronRight, X } from '@lucide/vue';
import type { Media } from '#shared/types/site';

/**
 * Capture agrandie, en entier (une capture haute défile dans la fenêtre).
 * Précédente et suivante aux boutons ou aux flèches du clavier ; Échap, la
 * croix ou un clic sur le fond referment, et le focus revient sur la
 * miniature qui l'a ouverte.
 */
const props = defineProps<{ shots: Media[]; name: string; domain: string }>();
/** Capture affichée (à partir de 0), ou null : fenêtre fermée. */
const index = defineModel<number | null>({ required: true });
const { t } = useI18n();

const dialog = ref<HTMLDialogElement | null>(null);
const scroller = ref<HTMLElement | null>(null);
let opener: HTMLElement | null = null;

watch(index, async (value, previous) => {
  await nextTick();
  if (value !== null && !dialog.value?.open) {
    opener = document.activeElement as HTMLElement | null;
    dialog.value?.showModal();
    document.documentElement.style.overflow = 'hidden';
  } else if (value === null && dialog.value?.open) {
    dialog.value.close();
  }
  // Nouvelle capture : on repart du haut.
  if (value !== null && value !== previous) scroller.value?.scrollTo({ top: 0 });
});

function close() {
  index.value = null;
}

function onClose() {
  document.documentElement.style.overflow = '';
  index.value = null;
  opener?.focus();
  opener = null;
}

function go(step: number) {
  if (index.value === null) return;
  const count = props.shots.length;
  index.value = (index.value + step + count) % count;
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight') go(1);
  else if (event.key === 'ArrowLeft') go(-1);
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) close();
}

onBeforeUnmount(() => {
  document.documentElement.style.overflow = '';
});
</script>

<template>
  <dialog
    ref="dialog"
    class="visionneuse m-auto h-[calc(100dvh-2rem)] max-h-none w-[calc(100%-1.5rem)] max-w-6xl overflow-hidden rounded-2xl bg-encre-profond p-0 text-white shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] backdrop:bg-encre-profond/80 backdrop:backdrop-blur-sm sm:h-[calc(100dvh-4rem)] sm:w-[calc(100%-4rem)]"
    :aria-label="t('products.viewer', { name })"
    @close="onClose"
    @keydown="onKey"
    @click="onBackdrop"
  >
    <div v-if="index !== null" class="sur-fond-sombre flex h-full flex-col">
      <!-- Barre du navigateur : adresse, position, fermeture -->
      <div class="flex h-14 shrink-0 items-center gap-3 border-b border-white/10 px-3 sm:px-4">
        <span class="hidden gap-1.5 sm:flex" aria-hidden="true">
          <span class="size-2.5 rounded-full bg-white/25" />
          <span class="size-2.5 rounded-full bg-white/25" />
          <span class="size-2.5 rounded-full bg-white/25" />
        </span>
        <span class="min-w-0 flex-1 truncate rounded-md bg-white/10 px-3 py-1 text-center text-sm text-ardoise-clair sm:mx-6">
          {{ domain }}
        </span>
        <span class="text-sm tabular-nums text-ardoise-clair" aria-live="polite">{{ index + 1 }} / {{ shots.length }}</span>
        <button
          type="button"
          class="grid size-10 place-items-center rounded-full hover:bg-white/10"
          :aria-label="t('products.closeViewer')"
          @click="close"
        >
          <X class="size-5" :stroke-width="2" aria-hidden="true" />
        </button>
      </div>

      <div class="relative min-h-0 flex-1">
        <div ref="scroller" class="h-full overflow-y-auto overscroll-contain">
          <AppImage :media="shots[index]!" sizes="(min-width: 1152px) 1152px, 100vw" eager class="mx-auto block h-auto w-full" />
        </div>
        <template v-if="shots.length > 1">
          <button
            type="button"
            class="fleche left-3"
            :aria-label="t('products.previous')"
            @click="go(-1)"
          >
            <ChevronLeft class="size-6" :stroke-width="2" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="fleche right-3"
            :aria-label="t('products.next')"
            @click="go(1)"
          >
            <ChevronRight class="size-6" :stroke-width="2" aria-hidden="true" />
          </button>
        </template>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.fleche {
  position: absolute;
  top: 50%;
  display: grid;
  width: 3rem;
  height: 3rem;
  place-items: center;
  border-radius: 9999px;
  transform: translateY(-50%);
  background-color: rgb(6 17 31 / 0.75);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.15);
  color: #fff;
  transition: background-color 0.15s;
}
.fleche:hover {
  background-color: var(--color-action);
  color: var(--color-encre);
}

.visionneuse[open] {
  animation: apparition 0.2s ease-out;
}
@keyframes apparition {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  .visionneuse[open] {
    animation: none;
  }
  .fleche {
    transition: none;
  }
}
</style>
