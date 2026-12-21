import type { AdminMedia } from '#shared/types/admin';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml'];
export const MEDIA_ACCEPT = ACCEPTED.join(',');

/** Fichier écarté avant l'envoi. */
class RejectedFile extends Error {}

/**
 * Envoi d'images vers la médiathèque, une à une : chaque image est convertie
 * en WebP par l'API. Les fichiers refusés sont listés avec la raison.
 */
export function useMediaUpload() {
  const api = useAdminApi();
  const pending = ref(0);
  const errors = ref<string[]>([]);

  async function upload(files: FileList | File[]): Promise<AdminMedia[]> {
    errors.value = [];
    const list = [...files];
    const done: AdminMedia[] = [];
    pending.value = list.length;
    for (const file of list) {
      try {
        if (!ACCEPTED.includes(file.type)) throw new RejectedFile('format refusé (JPEG, PNG, WebP, AVIF, GIF ou SVG)');
        if (file.size > MAX_BYTES) throw new RejectedFile('plus de 10 Mo');
        const body = new FormData();
        body.append('file', file);
        done.push(await api<AdminMedia>('/admin/media', { method: 'POST', body }));
      } catch (e) {
        const reason = e instanceof RejectedFile ? e.message : apiErrorMessage(e, 'envoi impossible');
        errors.value.push(`${file.name} : ${reason}`);
      } finally {
        pending.value -= 1;
      }
    }
    return done;
  }

  return { pending, errors, upload };
}
