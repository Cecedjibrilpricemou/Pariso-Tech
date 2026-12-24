/** Lit le mode posé par le script d'en-tête et suit le réglage du système tant qu'aucun choix n'est fait. */
export default defineNuxtPlugin(() => {
  const { theme, apply } = useTheme();
  theme.value = document.documentElement.classList.contains('dark') ? 'dark' : 'light';

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', (event) => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch {
      // Stockage indisponible : on suit le système.
    }
    if (!saved) apply(event.matches ? 'dark' : 'light');
  });
});
