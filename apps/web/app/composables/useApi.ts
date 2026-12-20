import type { UseFetchOptions } from 'nuxt/app';

/** `useFetch` branché sur l'API Pariso Tech (voir plugins/api.ts). */
export function useApi<T>(
  url: string | (() => string),
  options?: UseFetchOptions<T>,
) {
  return useFetch(url, {
    ...options,
    $fetch: useNuxtApp().$api as typeof $fetch,
  });
}
