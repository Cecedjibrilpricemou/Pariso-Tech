/** Adresse de base du back office (« /<adresse secrète> »), lue dans l'URL. */
export function useAdminBase() {
  const route = useRoute();
  return computed(() => `/${String(route.params.espace ?? '')}`);
}

/**
 * Appels à l'API du back office (cookie de session envoyé automatiquement).
 * Session expirée : retour à la page de connexion, puis à la page en cours.
 */
export function useAdminApi() {
  const nuxtApp = useNuxtApp();
  const route = useRoute();
  const base = useAdminBase();
  return $fetch.create({
    baseURL: '/api',
    onResponseError({ request, response }) {
      if (response.status !== 401 || route.name === 'espace-connexion') return;
      // Mauvais mot de passe ou code lors d'un changement : pas une session expirée.
      if (/\/admin\/(password|profile\/email|accounts)/.test(String(request))) return;
      nuxtApp.runWithContext(() => {
        useAdminStore().me = null;
        return navigateTo({ path: `${base.value}/connexion`, query: { retour: route.fullPath, expiree: '1' } });
      });
    },
  });
}
