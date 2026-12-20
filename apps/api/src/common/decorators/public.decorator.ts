import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Toutes les routes exigent une session admin par défaut.
 * @Public() ouvre une route au site public (lecture des contenus, demandes…).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
