/**
 * Contenu d'une page de détail. Une fiche absente (ou masquée) affiche la page
 * « introuvable » avec le bon code HTTP, une panne de l'API la page d'erreur.
 */
export async function useApiPage<T>(path: () => string) {
  const { locale } = useI18n();
  const result = await useApi<T>(path, { query: { locale } });
  const error = result.error.value;
  if (error) {
    throw createError({
      statusCode: error.statusCode === 404 ? 404 : 502,
      statusMessage: error.statusCode === 404 ? 'Not Found' : 'Bad Gateway',
      fatal: true,
    });
  }
  return result;
}
