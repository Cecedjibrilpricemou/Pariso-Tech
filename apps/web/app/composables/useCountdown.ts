/**
 * Compte à rebours en secondes (ex. « Renvoyer le code dans 42 s »).
 * Calculé depuis une heure de fin : reste juste même si l'onglet passe en
 * arrière-plan et que le navigateur ralentit les minuteries.
 *
 *   const wait = useCountdown();
 *   wait.start(60);   wait.remaining.value  -> 60, 59, … 0
 */
export function useCountdown() {
  const endsAt = ref(0);
  const now = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | undefined;

  const remaining = computed(() => Math.max(0, Math.ceil((endsAt.value - now.value) / 1000)));

  function stop() {
    clearInterval(timer);
    timer = undefined;
    endsAt.value = 0;
  }

  function start(seconds: number) {
    clearInterval(timer);
    now.value = Date.now();
    endsAt.value = now.value + seconds * 1000;
    timer = setInterval(() => {
      now.value = Date.now();
      if (now.value >= endsAt.value) clearInterval(timer);
    }, 1000);
  }

  onBeforeUnmount(() => clearInterval(timer));
  return { remaining, start, stop };
}
