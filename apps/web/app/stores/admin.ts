/** Back office : administrateur connecté et compteurs du menu. */
export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  role: 'OWNER' | 'MEMBER';
  permissions: string[];
  /** « totp » : application d'authentification (propriétaire) ; « email » : code reçu par e-mail. */
  secondFactor?: 'totp' | 'email';
  /** Codes de secours restants (connexion sans téléphone). */
  recoveryCodesLeft?: number;
}

export const useAdminStore = defineStore('admin', () => {
  const me = ref<AdminUser | null>(null);
  const counts = ref({ newRequests: 0, newMessages: 0, pendingReviews: 0 });

  /** Le propriétaire a accès à tout, y compris la gestion des administrateurs. */
  const isOwner = computed(() => me.value?.role === 'OWNER');
  /** Vrai si la personne a au moins un des droits donnés. */
  function can(...any: Permission[]) {
    return isOwner.value || any.some((p) => me.value?.permissions.includes(p));
  }

  /** La session est dans un cookie httpOnly : on demande à l'API qui est connecté. */
  async function fetchMe() {
    try {
      me.value = await $fetch<AdminUser>('/api/auth/me');
    } catch {
      me.value = null;
    }
  }

  /** Demandes et messages nouveaux, avis à valider (pastilles du menu). */
  async function refreshCounts() {
    const count = (path: string, status: string) =>
      $fetch<{ total: number }>(path, { query: { status, limit: 1 } }).then((r) => r.total);
    try {
      const [newRequests, newMessages, pendingReviews] = await Promise.all([
        can('requests') ? count('/api/admin/requests', 'NEW') : 0,
        can('messages') ? count('/api/admin/messages', 'NEW') : 0,
        can('reviews') ? count('/api/admin/reviews', 'PENDING') : 0,
      ]);
      counts.value = { newRequests, newMessages, pendingReviews };
    } catch {
      // Les pastilles sont un confort : une erreur ne bloque rien.
    }
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    me.value = null;
  }

  return { me, counts, isOwner, can, fetchMe, refreshCounts, logout };
});
