/**
 * Toasts du back office : messages brefs en bas à droite de l'écran.
 *
 *   const toast = useToast();
 *   toast.success('Nom enregistré.');
 *   toast.error(apiErrorMessage(e));   // « serveur injoignable » reconnu tout seul
 *
 * Un succès disparaît après 5 s, une erreur après 9 s (pause au survol).
 */
export type ToastKind = 'success' | 'error' | 'network' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message: string;
  /** Durée d'affichage en millisecondes. */
  duration: number;
}

const TITLES: Record<ToastKind, string> = {
  success: 'C’est fait',
  error: 'Échec',
  network: 'Connexion impossible',
  info: 'À savoir',
};
const DURATIONS: Record<ToastKind, number> = { success: 5000, error: 9000, network: 9000, info: 6000 };
/** Au-delà, les plus anciens sont retirés. */
const MAX = 4;

let nextId = 1;

export function useToast() {
  const toasts = useState<Toast[]>('admin-toasts', () => []);

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function show(kind: ToastKind, message: string, title?: string) {
    if (!message) return;
    // Erreur réseau : même texte que apiErrorMessage, titre et icône dédiés.
    const resolved: ToastKind = kind === 'error' && message === NETWORK_ERROR ? 'network' : kind;
    // Le même message déjà affiché : on ne l'empile pas.
    const same = toasts.value.find((t) => t.message === message && t.kind === resolved);
    if (same) dismiss(same.id);
    const toast: Toast = {
      id: nextId++,
      kind: resolved,
      title: title ?? TITLES[resolved],
      message,
      duration: DURATIONS[resolved],
    };
    toasts.value = [...toasts.value, toast].slice(-MAX);
    return toast.id;
  }

  return {
    toasts,
    dismiss,
    success: (message: string, title?: string) => show('success', message, title),
    error: (message: string, title?: string) => show('error', message, title),
    info: (message: string, title?: string) => show('info', message, title),
  };
}
