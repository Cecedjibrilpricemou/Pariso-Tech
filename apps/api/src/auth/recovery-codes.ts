import { createHash, randomInt } from 'node:crypto';

/** Nombre de codes de secours remis à chaque génération. */
export const RECOVERY_CODE_COUNT = 10;

/** Sans 0/O, 1/I/L : faciles à recopier depuis une feuille. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const GROUP = 5;

/** Un code lisible : deux groupes de 5 caractères, ex. « K7MXQ-3PZRD ». */
function generateOne() {
  let raw = '';
  for (let i = 0; i < GROUP * 2; i++) raw += ALPHABET[randomInt(ALPHABET.length)];
  return `${raw.slice(0, GROUP)}-${raw.slice(GROUP)}`;
}

/** Majuscules, sans espaces ni tirets : la saisie est tolérante. */
export const normalizeRecoveryCode = (code: string) =>
  code.toUpperCase().replace(/[\s-]/g, '');

/**
 * Empreinte stockée en base. Un code a ~50 bits d'aléa et la connexion
 * est limitée (5 essais puis blocage) : SHA-256 suffit.
 */
export const hashRecoveryCode = (code: string) =>
  createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');

/** Nouveaux codes : en clair (affichés une fois) et leurs empreintes. */
export function generateRecoveryCodes() {
  const codes = new Set<string>();
  while (codes.size < RECOVERY_CODE_COUNT) codes.add(generateOne());
  const plain = [...codes];
  return { plain, hashes: plain.map(hashRecoveryCode) };
}
