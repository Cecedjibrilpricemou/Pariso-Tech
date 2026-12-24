/** Back office : administrateur connecté et compteurs du menu. */
export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

export const useAdminStore = defineStore('admin', () => {
  const me = ref<AdminUser | null>(null);
  const counts = ref({ newRequests: 0, pendingReviews: 0 });

  /** La session est dans un cookie httpOnly : on demande à l'API qui est connecté. */
  async function fetchMe() {
    try {
      me.value = await $fetch<AdminUser>('/api/auth/me');
    } catch {
      me.value = null;
    }
  }

  /** Nombre de demandes nouvelles et d'avis à valider (pastilles du menu). */
  async function refreshCounts() {
    try {
      const [requests, reviews] = await Promise.all([
        $fetch<{ total: number }>('/api/admin/requests', { query: { status: 'NEW', limit: 1 } }),
        $fetch<{ total: number }>('/api/admin/reviews', { query: { status: 'PENDING', limit: 1 } }),
      ]);
      counts.value = { newRequests: requests.total, pendingReviews: reviews.total };
    } catch {
      // Les pastilles sont un confort : une erreur ne bloque rien.
    }
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    me.value = null;
  }

  return { me, counts, fetchMe, refreshCounts, logout };
});
