/**
 * Client HTTP de l'API, disponible partout sous `$api`.
 * Côté serveur il appelle l'API en direct (NUXT_API_BASE) ; côté navigateur
 * il passe par /api sur la même adresse que le site.
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const api = $fetch.create({
    baseURL: import.meta.server ? config.apiBase : config.public.apiBase,
  });
  return { provide: { api } };
});
