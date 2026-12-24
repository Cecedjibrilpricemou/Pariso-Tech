<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, WifiOff, X } from '@lucide/vue';
import type { Toast, ToastKind } from '~/composables/useToast';

/**
 * Pile des toasts, en haut à droite sous la barre du haut (au centre sur
 * téléphone) : ils ne cachent jamais la barre d'enregistrement du bas.
 * Deux zones annoncées aux lecteurs d'écran : polie pour les succès,
 * immédiate pour les erreurs.
 */
const { toasts, dismiss } = useToast();

const ICONS: Record<ToastKind, typeof CircleCheck> = {
  success: CircleCheck,
  error: CircleAlert,
  network: WifiOff,
  info: Info,
};
const ACCENTS: Record<ToastKind, string> = {
  success: 'text-[#47cd89]',
  error: 'text-[#f97066]',
  network: 'text-action-vif',
  info: 'text-ardoise-clair',
};

const polite = computed(() => toasts.value.filter((t) => t.kind === 'success' || t.kind === 'info'));
const urgent = computed(() => toasts.value.filter((t) => t.kind === 'error' || t.kind === 'network'));

// Minuterie de chaque toast, mise en pause au survol ou au focus.
const timers = new Map<number, { handle: ReturnType<typeof setTimeout>; started: number; left: number }>();
const paused = ref(new Set<number>());

function start(toast: Toast, left = toast.duration) {
  timers.set(toast.id, { handle: setTimeout(() => dismiss(toast.id), left), started: Date.now(), left });
}
function pause(toast: Toast) {
  const timer = timers.get(toast.id);
  if (!timer || paused.value.has(toast.id)) return;
  clearTimeout(timer.handle);
  timer.left -= Date.now() - timer.started;
  paused.value = new Set(paused.value).add(toast.id);
}
function resume(toast: Toast) {
  const timer = timers.get(toast.id);
  if (!timer || !paused.value.has(toast.id)) return;
  const next = new Set(paused.value);
  next.delete(toast.id);
  paused.value = next;
  start(toast, Math.max(timer.left, 1500));
}

watch(
  toasts,
  (list) => {
    for (const toast of list) if (!timers.has(toast.id)) start(toast);
    for (const [id, timer] of timers) {
      if (!list.some((t) => t.id === id)) {
        clearTimeout(timer.handle);
        timers.delete(id);
      }
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => timers.forEach((t) => clearTimeout(t.handle)));
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-3 px-4 pt-20 sm:items-end sm:px-6">
    <div v-for="zone in [{ list: polite, live: 'polite' }, { list: urgent, live: 'assertive' }]" :key="zone.live" :aria-live="zone.live as 'polite' | 'assertive'" role="region" :aria-label="zone.live === 'polite' ? tr('Notifications') : tr('Erreurs')" class="contents">
      <TransitionGroup name="toast">
        <div
          v-for="toast in zone.list"
          :key="toast.id"
          :data-toast="toast.kind"
          class="toast pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl bg-encre py-3.5 pr-3 pl-4 text-white shadow-[0_18px_40px_-16px_rgb(6_17_31/0.55)]"
          @mouseenter="pause(toast)"
          @mouseleave="resume(toast)"
          @focusin="pause(toast)"
          @focusout="resume(toast)"
        >
          <component :is="ICONS[toast.kind]" class="mt-0.5 size-5 shrink-0" :class="ACCENTS[toast.kind]" :stroke-width="2" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="font-semibold">{{ toast.title }}</p>
            <p class="mt-0.5 text-[0.9375rem] text-white/80">{{ toast.message }}</p>
            <NuxtLink
              v-if="toast.action"
              :to="toast.action.to"
              class="mt-2 inline-block text-[0.9375rem] font-semibold text-action-vif underline underline-offset-4 hover:text-white"
              @click="dismiss(toast.id)"
            >
              {{ toast.action.label }}
            </NuxtLink>
          </div>
          <button
            type="button"
            class="-mt-1 grid size-9 shrink-0 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white"
            :aria-label="tr('Fermer la notification')"
            @click="dismiss(toast.id)"
          >
            <X class="size-4" :stroke-width="2" aria-hidden="true" />
          </button>
          <!-- Temps restant -->
          <span
            class="toast-barre absolute bottom-0 left-0 h-0.5 w-full origin-left bg-current"
            :class="ACCENTS[toast.kind]"
            :style="{ animationDuration: `${toast.duration}ms`, animationPlayState: paused.has(toast.id) ? 'paused' : 'running' }"
            aria-hidden="true"
          />
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.toast-barre {
  animation: decompte linear forwards;
  opacity: 0.7;
}
@keyframes decompte {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.toast-enter-from {
  opacity: 0;
  transform: translateY(-12px) scale(0.98);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: opacity 0.15s;
  }
  .toast-enter-from,
  .toast-leave-to {
    transform: none;
  }
  .toast-barre {
    animation: none;
    display: none;
  }
}
</style>
