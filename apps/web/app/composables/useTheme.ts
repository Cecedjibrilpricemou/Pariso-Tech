/**
 * Mode clair ou sombre, sur le site et le back office.
 *
 * Au premier passage : le réglage du téléphone ou de l'ordinateur. Dès que
 * la personne choisit, son choix est gardé dans le navigateur. Le script de
 * nuxt.config (THEME_SCRIPT) pose la classe avant l'affichage : pas de flash.
 */
export type Theme = 'light' | 'dark';
export const THEME_KEY = 'pariso-theme';

export function useTheme() {
  const theme = useState<Theme>('theme', () => 'light');

  function apply(next: Theme) {
    const root = document.documentElement;
    // Pas de transition de couleurs pendant la bascule (sinon tout clignote).
    root.classList.add('theme-bascule');
    root.classList.toggle('dark', next === 'dark');
    theme.value = next;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-bascule')));
  }

  function toggle() {
    const next: Theme = theme.value === 'dark' ? 'light' : 'dark';
    apply(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Navigation privée stricte : le choix vaut pour la page seulement.
    }
  }

  return { theme, toggle, apply };
}
