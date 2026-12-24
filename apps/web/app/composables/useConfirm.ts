/**
 * Demande de confirmation dans une fenêtre du back office (pas window.confirm).
 *
 *   if (await useConfirm()({ title: 'Se déconnecter ?', confirmLabel: 'Se déconnecter', danger: true })) …
 *
 * La fenêtre est affichée par <AdminConfirmDialog /> dans la mise en page.
 */
export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Bouton de confirmation en rouge (action qui coupe ou supprime). */
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

export function useConfirmState() {
  return useState<PendingConfirm | null>('admin-confirm', () => null);
}

export function useConfirm() {
  const pending = useConfirmState();
  return (options: ConfirmOptions) =>
    new Promise<boolean>((resolve) => {
      pending.value?.resolve(false);
      pending.value = { ...options, resolve };
    });
}
