/**
 * Back office : pages/[espace]/…
 *
 * L'adresse secrète (NUXT_ADMIN_PATH) n'existe que côté serveur : elle n'est
 * ni dans le code envoyé au navigateur, ni dans les pages publiques. Le serveur
 * compare donc le premier segment de l'adresse et répond 404 s'il ne correspond
 * pas. Dans le navigateur, on vérifie ensuite que la session est ouverte.
 */
export default defineNuxtRouteMiddleware(async (to, from) => {
  if (!isEspaceRoute(to.name)) return;
  const espace = String(to.params.espace ?? '');

  if (import.meta.server) {
    const expected = useRuntimeConfig().adminPath;
    if (!isValidAdminPath(expected) || espace !== expected) {
      return abortNavigation(createError({ statusCode: 404, statusMessage: 'Page introuvable', fatal: true }));
    }
    useResponseHeader('X-Robots-Tag').value = 'noindex, nofollow';
    useResponseHeader('Cache-Control').value = 'no-store';
    return;
  }

  // Arrivée depuis le site public sans recharger : le serveur doit d'abord
  // vérifier l'adresse (un lien inconnu ne doit pas ouvrir le back office).
  const nuxtApp = useNuxtApp();
  if (!nuxtApp.isHydrating && from.matched.length && !isEspaceRoute(from.name)) {
    return navigateTo(to.fullPath, { external: true });
  }

  const admin = useAdminStore();
  if (to.name === 'espace-connexion') return;
  if (!admin.me) await admin.fetchMe();
  if (!admin.me) {
    return navigateTo({ path: `/${espace}/connexion`, query: to.fullPath === `/${espace}` ? {} : { retour: to.fullPath } });
  }

  // Rubrique non cochée par le propriétaire : retour au tableau de bord.
  const required = pagePermission(to.name, to.params);
  const allowed = required === null || (required === 'owner' ? admin.isOwner : admin.can(required));
  if (!allowed) {
    useToast().error('Vous n’avez pas accès à cette rubrique. Demandez-le au propriétaire du back office.', 'Accès refusé');
    return navigateTo(`/${espace}`);
  }
});
