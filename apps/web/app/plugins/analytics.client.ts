/**
 * Compteur de pages vues (statistiques du back office) : chemin et langue
 * uniquement, sans cookie ni identifiant. Une erreur n'est jamais affichée.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter();

  const send = (path: string) => {
    if (!/^\/[\w\-./~%]*$/.test(path) || path.length > 200) return;
    // Lu au moment de l'envoi : le plugin api est chargé après celui-ci.
    nuxtApp.$api('/public/analytics/pageview', {
      method: 'POST',
      body: { path, locale: nuxtApp.$i18n.locale.value },
    }).catch(() => {});
  };

  nuxtApp.hook('app:mounted', () => {
    const route = router.currentRoute.value;
    if (!isEspaceRoute(route.name)) send(route.path);
  });
  router.afterEach((to, from, failure) => {
    // Première page déjà comptée à l'affichage (from.matched vide).
    // Le back office n'est pas compté (et son adresse reste hors des stats).
    if (!failure && from.matched.length && to.path !== from.path && !isEspaceRoute(to.name)) send(to.path);
  });
});
