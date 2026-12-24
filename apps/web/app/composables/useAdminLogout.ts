/** Déconnexion du back office, après confirmation (menu du profil et bas du menu latéral). */
export function useAdminLogout() {
  const confirm = useConfirm();
  const admin = useAdminStore();
  const base = useAdminBase();
  return async () => {
    const ok = await confirm({
      title: 'Se déconnecter ?',
      message: 'Pour revenir, il faudra saisir à nouveau votre mot de passe et le code à 6 chiffres.',
      confirmLabel: 'Se déconnecter',
      danger: true,
    });
    if (!ok) return;
    await admin.logout();
    useToast().success('Vous êtes déconnecté.', 'À bientôt');
    await navigateTo(`${base.value}/connexion`);
  };
}
